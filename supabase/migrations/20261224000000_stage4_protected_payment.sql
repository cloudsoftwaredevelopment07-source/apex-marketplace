-- Etapa 4 — Pago Protegido y una orden por vendedor.
-- Aditiva: no borra orders.total ni order_items.price.
-- products.price sigue en dólares numeric. Esta migración convierte a centavos
-- solo dentro de las funciones de checkout.
-- Revisar contra el esquema real antes de ejecutarla.
-- No aplicar 20261218000000_prepare_cls_rls.sql como parte de este archivo.
--
-- Compatibilidad revisada:
-- orders.id, orders.buyer_id y order_items.order_id son uuid.
-- orders.total y order_items.price son numeric. order_items.quantity es integer.
-- orders.seller_id y las columnas *_cents todavía no existen.
-- products.seller_id es uuid y products.price es numeric en dólares.

create extension if not exists pgcrypto with schema extensions;

alter table public.orders
  add column if not exists seller_id uuid,
  add column if not exists checkout_id uuid,
  add column if not exists merchandise_cents integer,
  add column if not exists buyer_fee_cents integer,
  add column if not exists seller_fee_cents integer,
  add column if not exists buyer_total_cents integer,
  add column if not exists seller_payout_cents integer;

alter table public.order_items
  add column if not exists unit_price_cents integer,
  add column if not exists line_total_cents integer;

create index if not exists orders_seller_id_idx on public.orders (seller_id);
create index if not exists orders_checkout_id_idx on public.orders (checkout_id);
create index if not exists orders_buyer_id_idx on public.orders (buyer_id);

create table if not exists public.delivery_challenges (
  order_id uuid primary key references public.orders(id) on delete cascade,
  pin_hash text not null,
  qr_token_hash text not null,
  attempts integer not null default 0,
  verified_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.delivery_challenges enable row level security;

-- El PIN y el token no se leen desde el navegador. Solo las funciones security definer los tocan.
revoke all on table public.delivery_challenges from anon, authenticated;

create or replace function public.apex_price_cents(price_dollars numeric)
returns integer
language sql
immutable
as $$
  select round(coalesce(price_dollars, 0) * 100)::integer;
$$;

create or replace function public.apex_fee_cents(amount_cents integer, bps integer)
returns integer
language sql
immutable
as $$
  select round(coalesce(amount_cents, 0) * coalesce(bps, 0) / 10000.0)::integer;
$$;

create or replace function public.quote_protected_checkout(items jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, extensions
as $$
declare
  buyer uuid := auth.uid();
  item jsonb;
  product_row public.products%rowtype;
  qty integer;
  unit_cents integer;
  line_cents integer;
  groups jsonb := '{}'::jsonb;
  seller_key text;
  group_row jsonb;
  merchandise integer;
  seller_fee integer;
  buyer_fee integer;
  buyer_total integer;
  seller_payout integer;
  result_groups jsonb := '[]'::jsonb;
  checkout_total integer := 0;
begin
  if buyer is null then
    raise exception 'Inicia sesión para cotizar el pago';
  end if;
  if items is null or jsonb_typeof(items) <> 'array' or jsonb_array_length(items) = 0 then
    raise exception 'El carrito está vacío';
  end if;

  for item in select value from jsonb_array_elements(items)
  loop
    qty := coalesce((item->>'quantity')::integer, 0);
    if qty < 1 or qty > 20 then
      raise exception 'Cantidad no válida';
    end if;

    select * into product_row
    from public.products
    where id = (item->>'product_id')::uuid
      and status = 'active';

    if not found then
      raise exception 'Producto no disponible';
    end if;
    if product_row.seller_id = buyer then
      raise exception 'No puedes comprar tu propio producto';
    end if;

    unit_cents := public.apex_price_cents(product_row.price);
    line_cents := unit_cents * qty;
    seller_key := product_row.seller_id::text;
    group_row := coalesce(groups->seller_key, jsonb_build_object(
      'seller_id', product_row.seller_id,
      'lines', '[]'::jsonb,
      'merchandise_cents', 0
    ));
    group_row := jsonb_set(group_row, '{lines}', (group_row->'lines') || jsonb_build_array(jsonb_build_object(
      'product_id', product_row.id,
      'title', product_row.title,
      'quantity', qty,
      'unit_price_cents', unit_cents,
      'line_total_cents', line_cents
    )));
    group_row := jsonb_set(
      group_row,
      '{merchandise_cents}',
      to_jsonb((group_row->>'merchandise_cents')::integer + line_cents)
    );
    groups := jsonb_set(groups, array[seller_key], group_row);
  end loop;

  for seller_key, group_row in select key, value from jsonb_each(groups)
  loop
    merchandise := (group_row->>'merchandise_cents')::integer;
    seller_fee := public.apex_fee_cents(merchandise, 600);
    buyer_fee := public.apex_fee_cents(merchandise, 500) + 50;
    buyer_total := merchandise + buyer_fee;
    seller_payout := merchandise - seller_fee;
    checkout_total := checkout_total + buyer_total;
    result_groups := result_groups || jsonb_build_array(group_row || jsonb_build_object(
      'seller_fee_cents', seller_fee,
      'buyer_fee_cents', buyer_fee,
      'buyer_total_cents', buyer_total,
      'seller_payout_cents', seller_payout
    ));
  end loop;

  return jsonb_build_object(
    'groups', result_groups,
    'buyer_total_cents', checkout_total
  );
end;
$$;

create or replace function public.create_protected_checkout(items jsonb, shipping_address text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  buyer uuid := auth.uid();
  quote jsonb;
  group_row jsonb;
  line jsonb;
  new_checkout uuid := gen_random_uuid();
  new_order uuid;
  pin text;
  qr_token text;
  created jsonb := '[]'::jsonb;
  address text := trim(coalesce(shipping_address, ''));
begin
  if buyer is null then
    raise exception 'Inicia sesión para pagar';
  end if;
  if address = '' then
    raise exception 'Ingresa una dirección de entrega';
  end if;

  quote := public.quote_protected_checkout(items);

  for group_row in select value from jsonb_array_elements(quote->'groups')
  loop
    insert into public.orders (
      buyer_id,
      seller_id,
      checkout_id,
      total,
      status,
      shipping_address,
      merchandise_cents,
      buyer_fee_cents,
      seller_fee_cents,
      buyer_total_cents,
      seller_payout_cents
    ) values (
      buyer,
      (group_row->>'seller_id')::uuid,
      new_checkout,
      (group_row->>'buyer_total_cents')::numeric / 100,
      'protected',
      address,
      (group_row->>'merchandise_cents')::integer,
      (group_row->>'buyer_fee_cents')::integer,
      (group_row->>'seller_fee_cents')::integer,
      (group_row->>'buyer_total_cents')::integer,
      (group_row->>'seller_payout_cents')::integer
    )
    returning id into new_order;

    for line in select value from jsonb_array_elements(group_row->'lines')
    loop
      insert into public.order_items (
        order_id,
        product_id,
        seller_id,
        quantity,
        price,
        unit_price_cents,
        line_total_cents
      ) values (
        new_order,
        (line->>'product_id')::uuid,
        (group_row->>'seller_id')::uuid,
        (line->>'quantity')::integer,
        (line->>'unit_price_cents')::numeric / 100,
        (line->>'unit_price_cents')::integer,
        (line->>'line_total_cents')::integer
      );
    end loop;

    pin := lpad((floor(random() * 1000000))::integer::text, 6, '0');
    qr_token := encode(extensions.gen_random_bytes(16), 'hex');
    insert into public.delivery_challenges (order_id, pin_hash, qr_token_hash)
    values (
      new_order,
      encode(extensions.digest(pin, 'sha256'), 'hex'),
      encode(extensions.digest(qr_token, 'sha256'), 'hex')
    );

    created := created || jsonb_build_array(jsonb_build_object(
      'order_id', new_order,
      'seller_id', group_row->>'seller_id',
      'status', 'protected',
      'buyer_total_cents', (group_row->>'buyer_total_cents')::integer,
      'delivery_pin', pin,
      'qr_token', qr_token
    ));
  end loop;

  return jsonb_build_object(
    'checkout_id', new_checkout,
    'buyer_total_cents', (quote->>'buyer_total_cents')::integer,
    'orders', created
  );
end;
$$;

create or replace function public.issue_delivery_codes(p_order_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  buyer uuid := auth.uid();
  order_row public.orders%rowtype;
  pin text;
  qr_token text;
begin
  if buyer is null then
    raise exception 'Inicia sesión';
  end if;

  select * into order_row from public.orders where id = p_order_id;
  if not found or order_row.buyer_id <> buyer then
    raise exception 'No puedes ver los códigos de este pedido';
  end if;
  if order_row.status not in ('protected', 'held') then
    raise exception 'Este pedido no está en Pago Protegido';
  end if;

  pin := lpad((floor(random() * 1000000))::integer::text, 6, '0');
  qr_token := encode(extensions.gen_random_bytes(16), 'hex');

  insert into public.delivery_challenges (order_id, pin_hash, qr_token_hash, attempts, verified_at)
  values (
    p_order_id,
    encode(extensions.digest(pin, 'sha256'), 'hex'),
    encode(extensions.digest(qr_token, 'sha256'), 'hex'),
    0,
    null
  )
  on conflict (order_id) do update
  set pin_hash = excluded.pin_hash,
      qr_token_hash = excluded.qr_token_hash,
      attempts = 0,
      verified_at = null,
      created_at = now();

  return jsonb_build_object(
    'order_id', p_order_id,
    'delivery_pin', pin,
    'qr_token', qr_token
  );
end;
$$;

create or replace function public.confirm_protected_delivery(p_order_id uuid, p_pin text, p_qr_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  actor uuid := auth.uid();
  order_row public.orders%rowtype;
  challenge public.delivery_challenges%rowtype;
begin
  if actor is null then
    raise exception 'Inicia sesión';
  end if;
  if p_pin is null or p_pin !~ '^[0-9]{6}$' then
    raise exception 'El PIN debe tener 6 dígitos';
  end if;
  if p_qr_token is null or length(trim(p_qr_token)) < 8 then
    raise exception 'El código QR no es válido';
  end if;

  select * into order_row from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'Pedido no encontrado';
  end if;
  if order_row.seller_id is distinct from actor and order_row.buyer_id <> actor then
    raise exception 'No puedes confirmar este pedido';
  end if;
  if order_row.status not in ('protected', 'held') then
    raise exception 'Este pedido no está en Pago Protegido';
  end if;

  select * into challenge from public.delivery_challenges where order_id = p_order_id for update;
  if not found or challenge.verified_at is not null then
    raise exception 'No hay una verificación pendiente';
  end if;
  if challenge.attempts >= 5 then
    raise exception 'Demasiados intentos. El comprador debe generar códigos nuevos';
  end if;

  if challenge.pin_hash <> encode(extensions.digest(p_pin, 'sha256'), 'hex')
     or challenge.qr_token_hash <> encode(extensions.digest(trim(p_qr_token), 'sha256'), 'hex') then
    update public.delivery_challenges
    set attempts = attempts + 1
    where order_id = p_order_id;
    raise exception 'PIN o QR incorrecto';
  end if;

  update public.delivery_challenges
  set verified_at = now()
  where order_id = p_order_id;

  update public.orders
  set status = 'released'
  where id = p_order_id;

  return jsonb_build_object(
    'order_id', p_order_id,
    'status', 'released'
  );
end;
$$;

revoke all on function public.quote_protected_checkout(jsonb) from public;
revoke all on function public.create_protected_checkout(jsonb, text) from public;
revoke all on function public.issue_delivery_codes(uuid) from public;
revoke all on function public.confirm_protected_delivery(uuid, text, text) from public;
grant execute on function public.quote_protected_checkout(jsonb) to authenticated;
grant execute on function public.create_protected_checkout(jsonb, text) to authenticated;
grant execute on function public.issue_delivery_codes(uuid) to authenticated;
grant execute on function public.confirm_protected_delivery(uuid, text, text) to authenticated;

-- Lectura de los montos nuevos. El navegador no recibe grant para escribirlos.
grant select (
  seller_id, checkout_id, merchandise_cents, buyer_fee_cents, seller_fee_cents,
  buyer_total_cents, seller_payout_cents
) on public.orders to authenticated;
grant select (unit_price_cents, line_total_cents) on public.order_items to authenticated;

-- Si la migración de CLS ya revocó privilegios de tabla, estas columnas necesitan grant propio.
-- El checkout nuevo escribe por RPC security definer, no desde el navegador.
