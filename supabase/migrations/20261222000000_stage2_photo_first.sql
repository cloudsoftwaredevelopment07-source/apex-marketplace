-- Etapa 2 — publicación foto-primero.
-- Aditiva: no borra products.images, products.video_url ni products.videos.
-- Revisar tipos contra el esquema real antes de ejecutarla.
-- No aplicar 20261218000000_prepare_cls_rls.sql como parte de este archivo.
--
-- Compatibilidad revisada contra el proyecto real:
-- products.id y products.seller_id son uuid; products.category es texto con
-- los slugs ropa, calzado, accesorios, electronica, hogar y otros.
-- No copia images/videos a product_media: hay publicaciones con más de 6 fotos
-- o más de 1 video, y el trigger rechazaría esas filas. Esas publicaciones
-- siguen leyéndose desde las columnas actuales hasta que se guarden de nuevo.

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  sort_order integer not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

insert into public.categories (slug, name, sort_order)
values
  ('ropa', 'Ropa', 1),
  ('calzado', 'Calzado', 2),
  ('accesorios', 'Accesorios', 3),
  ('electronica', 'Electrónica', 4),
  ('hogar', 'Hogar', 5),
  ('otros', 'Otros', 6)
on conflict (slug) do update
set name = excluded.name,
    sort_order = excluded.sort_order;

alter table public.products
  add column if not exists category_id uuid references public.categories(id);

create index if not exists products_category_id_idx
  on public.products (category_id);

update public.products p
set category_id = c.id
from public.categories c
where p.category_id is null
  and p.category = c.slug;

create table if not exists public.product_media (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  kind text not null check (kind in ('image', 'video')),
  storage_provider text not null default 'supabase' check (storage_provider in ('supabase', 'r2')),
  storage_path text not null,
  public_url text not null,
  sort_order integer not null default 0,
  width integer,
  height integer,
  duration_seconds numeric,
  mime_type text,
  created_at timestamptz not null default now(),
  constraint product_media_video_duration check (
    kind <> 'video' or duration_seconds is null or duration_seconds <= 30
  )
);

create index if not exists product_media_product_sort_idx
  on public.product_media (product_id, sort_order);

-- Como máximo 6 fotos y 1 video por producto. Se valida también en el cliente.
create or replace function public.enforce_product_media_limits()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  image_count integer;
  video_count integer;
begin
  select
    count(*) filter (where kind = 'image'),
    count(*) filter (where kind = 'video')
  into image_count, video_count
  from public.product_media
  where product_id = new.product_id
    and id is distinct from new.id;

  if new.kind = 'image' and image_count >= 6 then
    raise exception 'Máximo 6 fotos por producto';
  end if;
  if new.kind = 'video' and video_count >= 1 then
    raise exception 'Máximo 1 video por producto';
  end if;
  return new;
end;
$$;

drop trigger if exists enforce_product_media_limits on public.product_media;
create trigger enforce_product_media_limits
  before insert or update on public.product_media
  for each row
  execute procedure public.enforce_product_media_limits();

alter table public.categories enable row level security;
alter table public.product_media enable row level security;

drop policy if exists categories_public_read on public.categories;
create policy categories_public_read on public.categories
  for select to anon, authenticated
  using (active = true);

drop policy if exists product_media_public_read on public.product_media;
create policy product_media_public_read on public.product_media
  for select to anon, authenticated
  using (
    exists (
      select 1 from public.products p
      where p.id = product_media.product_id
        and (p.status = 'active' or p.seller_id = auth.uid())
    )
  );

drop policy if exists product_media_seller_write on public.product_media;
create policy product_media_seller_write on public.product_media
  for all to authenticated
  using (
    exists (
      select 1 from public.products p
      where p.id = product_media.product_id
        and p.seller_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.products p
      where p.id = product_media.product_id
        and p.seller_id = auth.uid()
    )
  );

revoke all on table public.categories from anon, authenticated;
revoke all on table public.product_media from anon, authenticated;

grant select (id, slug, name, sort_order, active, created_at) on public.categories to anon, authenticated;
grant select (
  id, product_id, kind, storage_provider, storage_path, public_url,
  sort_order, width, height, duration_seconds, mime_type, created_at
) on public.product_media to anon, authenticated;
grant insert (
  product_id, kind, storage_provider, storage_path, public_url,
  sort_order, width, height, duration_seconds, mime_type
) on public.product_media to authenticated;
grant update (
  sort_order, public_url, storage_path, storage_provider,
  width, height, duration_seconds, mime_type
) on public.product_media to authenticated;
grant delete on public.product_media to authenticated;

-- Si la migración de CLS ya revocó los privilegios de tabla, category_id
-- necesita grant propio. Si los privilegios de tabla siguen vigentes, esto no los amplía.
grant select (category_id) on public.products to anon, authenticated;
grant insert (category_id) on public.products to authenticated;
grant update (category_id) on public.products to authenticated;

-- products.category_id queda disponible para el cliente cuando esta migración
-- ya está aplicada. Las columnas images, video_url y videos se mantienen
-- para que catálogo, carrito y reels sigan leyendo el esquema actual.
