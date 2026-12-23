-- APEX — Column-Level Security and stricter RLS.
-- This file is the database half of src/lib/security/columns.js.
-- It is NOT applied automatically. Review column types against the live
-- schema (ids are assumed uuid) before running it in the Supabase SQL editor.
--
-- After it is applied:
--   * anon/authenticated can no longer SELECT * or write undeclared columns
--   * profile email/role stay on the owner's row; other users read public_profiles
--   * product view counts go through increment_product_views
--   * a user cannot promote their own role

create or replace function public.is_admin(uid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = uid
      and role = 'admin'
  );
$$;

revoke all on function public.is_admin(uuid) from public;
grant execute on function public.is_admin(uuid) to authenticated;

create or replace function public.protect_profile_privileges()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    if new.role is distinct from 'user' and not public.is_admin(auth.uid()) then
      new.role := 'user';
    end if;
    return new;
  end if;

  if new.role is distinct from old.role and not public.is_admin(auth.uid()) then
    new.role := old.role;
  end if;
  if new.email is distinct from old.email and not public.is_admin(auth.uid()) then
    new.email := old.email;
  end if;
  return new;
end;
$$;

drop trigger if exists protect_profile_privileges on public.profiles;
create trigger protect_profile_privileges
  before insert or update on public.profiles
  for each row
  execute function public.protect_profile_privileges();

create or replace function public.increment_product_views(p_product_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.products
  set views = coalesce(views, 0) + 1
  where id = p_product_id
    and status = 'active';
end;
$$;

revoke all on function public.increment_product_views(uuid) from public;
grant execute on function public.increment_product_views(uuid) to authenticated;

-- Public profile projection. security_invoker = false so the view can expose
-- only safe columns while RLS on profiles hides email and role from other users.
drop view if exists public.public_profiles;
create view public.public_profiles
with (security_invoker = false) as
select id, full_name, avatar_url, bio
from public.profiles;

grant select on public.public_profiles to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Column privileges. RLS still decides which rows; grants decide which columns.
-- ---------------------------------------------------------------------------

revoke all on table public.products from anon, authenticated;
grant select (
  id, seller_id, title, description, price, category, category_id, slug,
  images, video_url, videos, status, views, created_at
) on public.products to anon, authenticated;
grant insert (
  seller_id, title, description, price, category, category_id,
  images, video_url, videos, status
) on public.products to authenticated;
grant update (
  title, description, price, category, category_id, images, video_url, videos, status
) on public.products to authenticated;
grant delete on public.products to authenticated;

revoke all on table public.profiles from anon, authenticated;
grant select (id, full_name, avatar_url, bio) on public.profiles to anon, authenticated;
grant select (email, role, updated_at) on public.profiles to authenticated;
grant insert (id, email, full_name, role) on public.profiles to authenticated;
grant update (full_name, bio, avatar_url, updated_at) on public.profiles to authenticated;

revoke all on table public.orders from anon, authenticated;
grant select (
  id, buyer_id, total, status, shipping_address, created_at
) on public.orders to authenticated;
grant insert (buyer_id, total, status, shipping_address) on public.orders to authenticated;
grant update (status) on public.orders to authenticated;

revoke all on table public.order_items from anon, authenticated;
grant select (order_id, product_id, seller_id, quantity, price) on public.order_items to authenticated;
grant insert (order_id, product_id, seller_id, quantity, price) on public.order_items to authenticated;

revoke all on table public.conversations from anon, authenticated;
grant select (id, product_id, buyer_id, seller_id, updated_at) on public.conversations to authenticated;
grant insert (product_id, buyer_id, seller_id) on public.conversations to authenticated;
grant update (updated_at) on public.conversations to authenticated;

revoke all on table public.messages from anon, authenticated;
grant select (
  id, conversation_id, sender_id, content, image_url, read_at, created_at
) on public.messages to authenticated;
grant insert (conversation_id, sender_id, content, image_url) on public.messages to authenticated;
grant update (read_at) on public.messages to authenticated;

revoke all on table public.user_events from anon, authenticated;
grant select (user_id, product_id, event_type) on public.user_events to authenticated;
grant insert (user_id, product_id, event_type) on public.user_events to authenticated;

-- ---------------------------------------------------------------------------
-- Row policies
-- ---------------------------------------------------------------------------

alter table public.products enable row level security;
alter table public.profiles enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.user_events enable row level security;

drop policy if exists products_select on public.products;
create policy products_select on public.products
  for select to anon, authenticated
  using (
    status = 'active'
    or seller_id = auth.uid()
    or public.is_admin(auth.uid())
  );

drop policy if exists products_insert on public.products;
create policy products_insert on public.products
  for insert to authenticated
  with check (seller_id = auth.uid() and status = 'active');

drop policy if exists products_update on public.products;
create policy products_update on public.products
  for update to authenticated
  using (seller_id = auth.uid() or public.is_admin(auth.uid()))
  with check (seller_id = auth.uid() or public.is_admin(auth.uid()));

drop policy if exists products_delete on public.products;
create policy products_delete on public.products
  for delete to authenticated
  using (seller_id = auth.uid() or public.is_admin(auth.uid()));

drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.is_admin(auth.uid()));

drop policy if exists profiles_insert_own on public.profiles;
create policy profiles_insert_own on public.profiles
  for insert to authenticated
  with check (id = auth.uid());

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = auth.uid() or public.is_admin(auth.uid()))
  with check (id = auth.uid() or public.is_admin(auth.uid()));

create or replace function public.can_read_order(order_uuid uuid, uid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_admin(uid)
    or exists (
      select 1 from public.orders o
      where o.id = order_uuid and o.buyer_id = uid
    )
    or exists (
      select 1 from public.order_items oi
      where oi.order_id = order_uuid and oi.seller_id = uid
    );
$$;

revoke all on function public.can_read_order(uuid, uuid) from public;
grant execute on function public.can_read_order(uuid, uuid) to authenticated;

drop policy if exists orders_select on public.orders;
create policy orders_select on public.orders
  for select to authenticated
  using (public.can_read_order(id, auth.uid()));

drop policy if exists orders_insert on public.orders;
create policy orders_insert on public.orders
  for insert to authenticated
  with check (buyer_id = auth.uid() and status = 'pending_payment');

drop policy if exists orders_update on public.orders;
create policy orders_update on public.orders
  for update to authenticated
  using (
    public.is_admin(auth.uid())
    or (buyer_id = auth.uid() and status in ('pending_payment', 'held'))
  )
  with check (
    public.is_admin(auth.uid())
    or (buyer_id = auth.uid() and status in ('held', 'released'))
  );

drop policy if exists order_items_select on public.order_items;
create policy order_items_select on public.order_items
  for select to authenticated
  using (seller_id = auth.uid() or public.can_read_order(order_id, auth.uid()));

drop policy if exists order_items_insert on public.order_items;
create policy order_items_insert on public.order_items
  for insert to authenticated
  with check (
    exists (
      select 1 from public.orders o
      where o.id = order_id
        and o.buyer_id = auth.uid()
    )
    and exists (
      select 1 from public.products p
      where p.id = product_id
        and p.seller_id = order_items.seller_id
    )
  );

drop policy if exists conversations_select on public.conversations;
create policy conversations_select on public.conversations
  for select to authenticated
  using (
    buyer_id = auth.uid()
    or seller_id = auth.uid()
    or public.is_admin(auth.uid())
  );

drop policy if exists conversations_insert on public.conversations;
create policy conversations_insert on public.conversations
  for insert to authenticated
  with check (
    buyer_id = auth.uid()
    and buyer_id <> seller_id
    and exists (
      select 1 from public.products p
      where p.id = product_id
        and p.seller_id = conversations.seller_id
    )
  );

drop policy if exists conversations_update on public.conversations;
create policy conversations_update on public.conversations
  for update to authenticated
  using (buyer_id = auth.uid() or seller_id = auth.uid())
  with check (buyer_id = auth.uid() or seller_id = auth.uid());

drop policy if exists messages_select on public.messages;
create policy messages_select on public.messages
  for select to authenticated
  using (
    exists (
      select 1 from public.conversations c
      where c.id = messages.conversation_id
        and (c.buyer_id = auth.uid() or c.seller_id = auth.uid() or public.is_admin(auth.uid()))
    )
  );

drop policy if exists messages_insert on public.messages;
create policy messages_insert on public.messages
  for insert to authenticated
  with check (
    sender_id = auth.uid()
    and exists (
      select 1 from public.conversations c
      where c.id = conversation_id
        and (c.buyer_id = auth.uid() or c.seller_id = auth.uid())
    )
  );

drop policy if exists messages_update_read on public.messages;
create policy messages_update_read on public.messages
  for update to authenticated
  using (
    sender_id <> auth.uid()
    and read_at is null
    and exists (
      select 1 from public.conversations c
      where c.id = messages.conversation_id
        and (c.buyer_id = auth.uid() or c.seller_id = auth.uid())
    )
  )
  with check (read_at is not null);

drop policy if exists user_events_select on public.user_events;
create policy user_events_select on public.user_events
  for select to authenticated
  using (user_id = auth.uid());

drop policy if exists user_events_insert on public.user_events;
create policy user_events_insert on public.user_events
  for insert to authenticated
  with check (user_id = auth.uid() and event_type = 'view');

-- Storage stays on the existing product-images bucket. When you tighten it,
-- allow authenticated uploads only under a folder named with auth.uid()
-- and public read of that bucket. Do not grant the service role to the browser.
