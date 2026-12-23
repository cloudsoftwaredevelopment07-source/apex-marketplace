-- Etapa 6 — recomendaciones y telemetría ligera.
-- Aditiva: no borra user_events ni products.views.
-- Revisar contra el esquema real antes de ejecutarla.
-- No aplicar 20261218000000_prepare_cls_rls.sql como parte de este archivo.
--
-- Compatibilidad revisada:
-- user_events tiene id, user_id, product_id, event_type y created_at.
-- No existen session_id, user_event_stats ni product_likes.
-- products.views, products.category, products.category_id, products.slug,
-- products.images text[] y products.videos text[] ya existen.
-- La Etapa 5 ya dejó conversation_reads y chat_offers.

create table if not exists public.user_event_stats (
  user_id uuid not null,
  product_id uuid not null references public.products(id) on delete cascade,
  event_type text not null check (event_type in ('view', 'click', 'like')),
  event_count integer not null default 1 check (event_count > 0),
  last_at timestamptz not null default now(),
  primary key (user_id, product_id, event_type)
);

create table if not exists public.product_likes (
  user_id uuid not null,
  product_id uuid not null references public.products(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, product_id)
);

create index if not exists user_events_user_created_idx
  on public.user_events (user_id, created_at desc);

create index if not exists user_events_created_idx
  on public.user_events (created_at);

create index if not exists user_events_dedupe_idx
  on public.user_events (user_id, product_id, event_type, created_at desc);

create index if not exists user_event_stats_user_last_idx
  on public.user_event_stats (user_id, last_at desc);

create index if not exists product_likes_product_idx
  on public.product_likes (product_id);

alter table public.user_event_stats enable row level security;
alter table public.product_likes enable row level security;

drop policy if exists user_event_stats_own on public.user_event_stats;
create policy user_event_stats_own on public.user_event_stats
  for select to authenticated
  using (user_id = auth.uid());

drop policy if exists product_likes_own on public.product_likes;
create policy product_likes_own on public.product_likes
  for select to authenticated
  using (user_id = auth.uid());

revoke all on table public.user_event_stats from anon, authenticated;
revoke all on table public.product_likes from anon, authenticated;
grant select (user_id, product_id, event_type, event_count, last_at)
  on public.user_event_stats to authenticated;
grant select (user_id, product_id, created_at)
  on public.product_likes to authenticated;

create or replace function public.record_user_event(p_product_id uuid, p_event_type text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  actor uuid := auth.uid();
  recent boolean := false;
  window_interval interval;
begin
  if actor is null then
    raise exception 'Inicia sesión';
  end if;
  if p_event_type not in ('view', 'click', 'like') then
    raise exception 'Evento no válido';
  end if;
  if not exists (
    select 1 from public.products p
    where p.id = p_product_id
      and (p.status = 'active' or p.seller_id = actor)
  ) then
    raise exception 'Producto no disponible';
  end if;

  window_interval := case
    when p_event_type = 'view' then interval '30 minutes'
    when p_event_type = 'click' then interval '10 minutes'
    else interval '0 seconds'
  end;

  select exists (
    select 1
    from public.user_event_stats s
    where s.user_id = actor
      and s.product_id = p_product_id
      and s.event_type = p_event_type
      and s.last_at > now() - window_interval
  ) into recent;

  insert into public.user_event_stats (user_id, product_id, event_type, event_count, last_at)
  values (actor, p_product_id, p_event_type, 1, now())
  on conflict (user_id, product_id, event_type) do update
  set event_count = public.user_event_stats.event_count + case when recent then 0 else 1 end,
      last_at = now();

  if not recent then
    insert into public.user_events (user_id, product_id, event_type)
    values (actor, p_product_id, p_event_type);
  end if;

  if p_event_type = 'view' and not recent then
    update public.products
    set views = coalesce(views, 0) + 1
    where id = p_product_id;
  end if;
end;
$$;

create or replace function public.toggle_product_like(p_product_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  actor uuid := auth.uid();
  liked boolean;
begin
  if actor is null then
    raise exception 'Inicia sesión';
  end if;
  if not exists (
    select 1 from public.products p
    where p.id = p_product_id
      and p.status = 'active'
  ) then
    raise exception 'Producto no disponible';
  end if;

  delete from public.product_likes
  where user_id = actor and product_id = p_product_id;

  if found then
    update public.user_event_stats
    set event_count = greatest(event_count - 1, 1),
        last_at = now()
    where user_id = actor
      and product_id = p_product_id
      and event_type = 'like';
    return false;
  end if;

  insert into public.product_likes (user_id, product_id)
  values (actor, p_product_id);
  perform public.record_user_event(p_product_id, 'like');
  liked := true;
  return liked;
end;
$$;

create or replace function public.recommend_products(p_limit integer default 8)
returns table (
  id uuid,
  seller_id uuid,
  title text,
  description text,
  price numeric,
  category text,
  category_id uuid,
  slug text,
  images text[],
  video_url text,
  videos text[],
  status text,
  views integer,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  actor uuid := auth.uid();
  safe_limit integer := greatest(1, least(coalesce(p_limit, 8), 12));
begin
  if actor is null then
    return query
    select
      p.id, p.seller_id, p.title, p.description, p.price, p.category, p.category_id,
      p.slug, p.images, p.video_url, p.videos, p.status, p.views, p.created_at
    from public.products p
    where p.status = 'active'
    order by p.created_at desc
    limit safe_limit;
    return;
  end if;

  return query
  with preference as (
    select
      coalesce(p.category_id::text, p.category) as pref_key,
      sum(
        s.event_count * case s.event_type
          when 'like' then 4
          when 'click' then 2
          else 1
        end
      ) as score
    from public.user_event_stats s
    join public.products p on p.id = s.product_id
    where s.user_id = actor
    group by 1
  ),
  ranked as (
    select
      p.id, p.seller_id, p.title, p.description, p.price, p.category, p.category_id,
      p.slug, p.images, p.video_url, p.videos, p.status, p.views, p.created_at,
      coalesce(pref.score, 0) as pref_score
    from public.products p
    left join preference pref
      on pref.pref_key = coalesce(p.category_id::text, p.category)
    where p.status = 'active'
      and p.seller_id <> actor
      and not exists (
        select 1 from public.product_likes l
        where l.user_id = actor and l.product_id = p.id
      )
  )
  select
    ranked.id, ranked.seller_id, ranked.title, ranked.description, ranked.price,
    ranked.category, ranked.category_id, ranked.slug, ranked.images, ranked.video_url,
    ranked.videos, ranked.status, ranked.views, ranked.created_at
  from ranked
  order by ranked.pref_score desc, ranked.views desc nulls last, ranked.created_at desc
  limit safe_limit;
end;
$$;

create or replace function public.purge_user_events(p_keep_days integer default 30)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  keep_days integer := greatest(7, least(coalesce(p_keep_days, 30), 90));
  deleted integer := 0;
  extra integer := 0;
begin
  delete from public.user_events
  where created_at < now() - make_interval(days => keep_days);
  get diagnostics deleted = row_count;

  with ranked as (
    select
      id,
      row_number() over (partition by user_id order by created_at desc) as rn
    from public.user_events
  )
  delete from public.user_events e
  using ranked r
  where e.id = r.id
    and r.rn > 400;
  get diagnostics extra = row_count;

  return deleted + extra;
end;
$$;

revoke all on function public.record_user_event(uuid, text) from public;
revoke all on function public.toggle_product_like(uuid) from public;
revoke all on function public.recommend_products(integer) from public;
revoke all on function public.purge_user_events(integer) from public;
grant execute on function public.record_user_event(uuid, text) to authenticated;
grant execute on function public.toggle_product_like(uuid) to authenticated;
grant execute on function public.recommend_products(integer) to anon, authenticated;
