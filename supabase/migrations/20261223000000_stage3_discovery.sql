-- Etapa 3 — búsqueda tolerante, slug público y apoyo a /explorar.
-- Aditiva: no borra columnas de products ni las tablas de la Etapa 2.
-- Revisar contra el esquema real antes de ejecutarla.
-- No aplicar 20261218000000_prepare_cls_rls.sql como parte de este archivo.
-- Si una extensión no se puede crear, detenerse y conservar el error.

create extension if not exists unaccent with schema extensions;
create extension if not exists pg_trgm with schema extensions;

create or replace function public.apex_normalize(input text)
returns text
language sql
immutable
parallel safe
set search_path = public, extensions
as $$
  select lower(extensions.unaccent(coalesce(input, '')));
$$;

alter table public.products
  add column if not exists slug text;

update public.products
set slug = trim(both '-' from regexp_replace(public.apex_normalize(title), '[^a-z0-9]+', '-', 'g'))
  || '-' || left(id::text, 8)
where slug is null or slug = '';

create unique index if not exists products_slug_uidx
  on public.products (slug);

create index if not exists products_title_trgm_idx
  on public.products
  using gin (public.apex_normalize(title) extensions.gin_trgm_ops);

create or replace function public.set_product_slug()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' or new.slug is null or new.slug = '' or new.title is distinct from old.title then
    new.slug := trim(both '-' from regexp_replace(public.apex_normalize(new.title), '[^a-z0-9]+', '-', 'g'))
      || '-' || left(new.id::text, 8);
  end if;
  return new;
end;
$$;

drop trigger if exists set_product_slug on public.products;
create trigger set_product_slug
  before insert or update of title, slug on public.products
  for each row
  execute procedure public.set_product_slug();

create or replace function public.search_products(
  q text default '',
  cat text default null,
  min_price numeric default null,
  max_price numeric default null,
  sort_key text default 'recent',
  only_video boolean default false
)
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
language sql
stable
security invoker
set search_path = public, extensions
as $$
  with normalized as (
    select public.apex_normalize(q) as query
  )
  select
    p.id,
    p.seller_id,
    p.title,
    p.description,
    p.price,
    p.category,
    p.category_id,
    p.slug,
    p.images,
    p.video_url,
    p.videos,
    p.status,
    p.views,
    p.created_at
  from public.products p
  left join public.categories c on c.id = p.category_id
  cross join normalized n
  where p.status = 'active'
    and (cat is null or cat = '' or p.category = cat)
    and (min_price is null or p.price >= min_price)
    and (max_price is null or p.price <= max_price)
    and (
      only_video is not true
      or p.video_url is not null
      or coalesce(array_length(p.videos, 1), 0) > 0
    )
    and (
      n.query = ''
      or public.apex_normalize(p.title) like '%' || n.query || '%'
      or public.apex_normalize(coalesce(p.description, '')) like '%' || n.query || '%'
      or public.apex_normalize(coalesce(c.name, p.category, '')) like '%' || n.query || '%'
      or extensions.similarity(public.apex_normalize(p.title), n.query) >= 0.25
      or extensions.similarity(public.apex_normalize(coalesce(c.name, p.category, '')), n.query) >= 0.3
      or exists (
        select 1
        from unnest(regexp_split_to_array(n.query, '\s+')) as token
        where token <> ''
          and (
            public.apex_normalize(p.title) like '%' || token || '%'
            or public.apex_normalize(coalesce(c.name, p.category, '')) like '%' || token || '%'
            or extensions.similarity(public.apex_normalize(p.title), token) >= 0.3
          )
      )
    )
  order by
    case when sort_key = 'price-asc' then p.price end asc nulls last,
    case when sort_key = 'price-desc' then p.price end desc nulls last,
    case
      when n.query <> '' then extensions.similarity(public.apex_normalize(p.title), n.query)
      else 0
    end desc,
    p.created_at desc;
$$;

revoke all on function public.search_products(text, text, numeric, numeric, text, boolean) from public;
grant execute on function public.search_products(text, text, numeric, numeric, text, boolean) to anon, authenticated;
grant execute on function public.apex_normalize(text) to anon, authenticated;

-- slug es público porque forma la URL /p/:slug. El trigger lo escribe;
-- el navegador no necesita grant de escritura sobre slug.
grant select (slug) on public.products to anon, authenticated;
