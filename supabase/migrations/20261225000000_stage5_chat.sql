-- Etapa 5 — chat profesional.
-- Aditiva: no borra messages.content, messages.image_url ni messages.read_at.
-- Revisar contra el esquema real antes de ejecutarla.
-- No aplicar 20261218000000_prepare_cls_rls.sql como parte de este archivo.
--
-- Compatibilidad revisada:
-- conversations.id y messages.id son uuid.
-- messages.read_at es timestamptz.
-- No existen conversation_reads, chat_offers, messages.kind ni messages.offer_cents.
-- La Etapa 4 ya dejó orders.seller_id y orders.buyer_total_cents.
-- products.slug ya existe.

create table if not exists public.conversation_reads (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null,
  last_read_at timestamptz not null default now(),
  last_read_message_id uuid references public.messages(id) on delete set null,
  primary key (conversation_id, user_id)
);

create table if not exists public.chat_offers (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null,
  amount_cents integer not null check (amount_cents > 0),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'countered', 'declined')),
  parent_offer_id uuid references public.chat_offers(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists chat_offers_conversation_idx
  on public.chat_offers (conversation_id, created_at);

alter table public.conversation_reads replica identity full;
alter table public.chat_offers replica identity full;

alter table public.conversation_reads enable row level security;
alter table public.chat_offers enable row level security;

drop policy if exists conversation_reads_participant on public.conversation_reads;
create policy conversation_reads_participant on public.conversation_reads
  for select to authenticated
  using (
    exists (
      select 1 from public.conversations c
      where c.id = conversation_reads.conversation_id
        and (c.buyer_id = auth.uid() or c.seller_id = auth.uid())
    )
  );

drop policy if exists chat_offers_participant_read on public.chat_offers;
create policy chat_offers_participant_read on public.chat_offers
  for select to authenticated
  using (
    exists (
      select 1 from public.conversations c
      where c.id = chat_offers.conversation_id
        and (c.buyer_id = auth.uid() or c.seller_id = auth.uid())
    )
  );

revoke all on table public.conversation_reads from anon, authenticated;
revoke all on table public.chat_offers from anon, authenticated;
grant select (conversation_id, user_id, last_read_at, last_read_message_id)
  on public.conversation_reads to authenticated;
grant select (id, conversation_id, sender_id, amount_cents, status, parent_offer_id, created_at)
  on public.chat_offers to authenticated;

create or replace function public.mark_conversation_read(p_conversation_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  actor uuid := auth.uid();
  last_id uuid;
begin
  if actor is null then
    raise exception 'Inicia sesión';
  end if;
  if not exists (
    select 1 from public.conversations c
    where c.id = p_conversation_id
      and (c.buyer_id = actor or c.seller_id = actor)
  ) then
    raise exception 'No puedes marcar esta conversación';
  end if;

  select m.id into last_id
  from public.messages m
  where m.conversation_id = p_conversation_id
  order by m.created_at desc
  limit 1;

  insert into public.conversation_reads (conversation_id, user_id, last_read_at, last_read_message_id)
  values (p_conversation_id, actor, now(), last_id)
  on conflict (conversation_id, user_id) do update
  set last_read_at = excluded.last_read_at,
      last_read_message_id = excluded.last_read_message_id;
end;
$$;

create or replace function public.create_chat_offer(p_conversation_id uuid, p_amount text, p_parent_offer_id uuid default null)
returns public.chat_offers
language plpgsql
security definer
set search_path = public
as $$
declare
  actor uuid := auth.uid();
  amount_cents integer;
  created public.chat_offers%rowtype;
begin
  if actor is null then
    raise exception 'Inicia sesión';
  end if;
  if not exists (
    select 1 from public.conversations c
    where c.id = p_conversation_id
      and (c.buyer_id = actor or c.seller_id = actor)
  ) then
    raise exception 'No puedes ofertar en esta conversación';
  end if;
  if p_amount is null or p_amount !~ '^[0-9]+([.][0-9]{1,2})?$' then
    raise exception 'Monto no válido';
  end if;

  amount_cents := round(p_amount::numeric * 100)::integer;
  if amount_cents < 1 then
    raise exception 'Monto no válido';
  end if;

  if p_parent_offer_id is not null then
    update public.chat_offers
    set status = 'countered'
    where id = p_parent_offer_id
      and conversation_id = p_conversation_id
      and status = 'pending'
      and sender_id <> actor;
    if not found then
      raise exception 'No puedes contraofertar esa oferta';
    end if;
  end if;

  insert into public.chat_offers (conversation_id, sender_id, amount_cents, status, parent_offer_id)
  values (p_conversation_id, actor, amount_cents, 'pending', p_parent_offer_id)
  returning * into created;

  update public.conversations set updated_at = now() where id = p_conversation_id;
  return created;
end;
$$;

create or replace function public.respond_chat_offer(p_offer_id uuid, p_action text)
returns public.chat_offers
language plpgsql
security definer
set search_path = public
as $$
declare
  actor uuid := auth.uid();
  offer public.chat_offers%rowtype;
begin
  if actor is null then
    raise exception 'Inicia sesión';
  end if;
  if p_action not in ('accepted', 'declined') then
    raise exception 'Acción no válida';
  end if;

  select * into offer from public.chat_offers where id = p_offer_id for update;
  if not found or offer.status <> 'pending' then
    raise exception 'La oferta ya no está pendiente';
  end if;
  if offer.sender_id = actor then
    raise exception 'No puedes responder tu propia oferta';
  end if;
  if not exists (
    select 1 from public.conversations c
    where c.id = offer.conversation_id
      and (c.buyer_id = actor or c.seller_id = actor)
  ) then
    raise exception 'No puedes responder esta oferta';
  end if;

  update public.chat_offers set status = p_action where id = p_offer_id
  returning * into offer;
  update public.conversations set updated_at = now() where id = offer.conversation_id;
  return offer;
end;
$$;

create or replace function public.reject_phishing_message()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.content ~* '(https?://|www\.)' then
    raise exception 'Por seguridad no se permiten enlaces externos en el chat';
  end if;
  if new.content ~* '(password|contraseña|pin de entrega|código qr|seed phrase)' then
    raise exception 'Por seguridad no envíes claves, PIN ni códigos de entrega en el chat';
  end if;
  return new;
end;
$$;

drop trigger if exists reject_phishing_message on public.messages;
create trigger reject_phishing_message
  before insert or update of content on public.messages
  for each row
  execute function public.reject_phishing_message();

revoke all on function public.mark_conversation_read(uuid) from public;
revoke all on function public.create_chat_offer(uuid, text, uuid) from public;
revoke all on function public.respond_chat_offer(uuid, text) from public;
grant execute on function public.mark_conversation_read(uuid) to authenticated;
grant execute on function public.create_chat_offer(uuid, text, uuid) to authenticated;
grant execute on function public.respond_chat_offer(uuid, text) to authenticated;

-- Canal privado: solo participantes de conversation:<uuid> pueden unirse al topic.
-- No activar RLS aquí: realtime.messages ya lo tiene y ALTER TABLE falla.
drop policy if exists conversation_private_realtime on realtime.messages;
create policy conversation_private_realtime on realtime.messages
  for select to authenticated
  using (
    exists (
      select 1 from public.conversations c
      where (select realtime.topic()) = 'conversation:' || c.id::text
        and (c.buyer_id = auth.uid() or c.seller_id = auth.uid())
    )
  );

do $$
begin
  alter publication supabase_realtime add table public.messages;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.chat_offers;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.conversation_reads;
exception when duplicate_object then null;
end $$;
