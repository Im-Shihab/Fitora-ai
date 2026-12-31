-- Complete table/column grants, harden RLS and RBAC helpers, restore initPlan
-- caching, fix message order-context validation, add inventory audit history,
-- review moderation/verified-purchase tracking, customer pending-order
-- cancellation, and COD payment receipt confirmation.
-- Apply AFTER 20261231163000_staff_permissions_and_order_tracking.sql.
-- IMPORTANT: Do not apply to production without explicit review and approval.
begin;

-- ============================================================================
-- 1. EXPLICIT DATA API GRANTS (required when auto_expose_new_tables is OFF)
-- ============================================================================
grant usage on schema public to anon, authenticated;

-- Public catalog + delivery zone reads
grant select on table
  public.categories,
  public.products,
  public.product_images,
  public.product_variants,
  public.product_reviews,
  public.delivery_zones
to anon, authenticated;

-- Catalog staff DML (gated strictly by RLS policies)
grant insert, update, delete on table
  public.categories,
  public.products,
  public.product_images,
  public.product_variants
to authenticated;

-- Customer profile: column-level UPDATE prevents changing id/firebase_uid/created_at
grant select, insert on table public.profiles to authenticated;
grant update (full_name, phone) on table public.profiles to authenticated;

-- Customer-owned tables (gated strictly by ownership RLS policies)
grant select, insert, update, delete on table
  public.addresses,
  public.wishlist_items,
  public.cart_items,
  public.product_views
to authenticated;

-- Customer reviews write (read already granted above)
grant insert, update, delete on table public.product_reviews to authenticated;

-- Messages: direct SELECT/INSERT only; read receipts go through fitora_mark_messages_read()
grant select, insert on table public.messages to authenticated;

-- Orders, order items, and staff_roles: SELECT only; all mutations go through RPCs
grant select on table
  public.orders,
  public.order_items,
  public.staff_roles
to authenticated;

revoke insert, update, delete on table
  public.orders,
  public.order_items,
  public.staff_roles
from anon, authenticated;

-- ============================================================================
-- 2. AUTH & RBAC HELPERS (safe for anon catalog evaluation, JWT-claim based)
-- ============================================================================
create or replace function public.fitora_is_authenticated() returns boolean
language plpgsql stable set search_path = '' as $$
begin
  return coalesce(auth.jwt()->>'role', '') = 'authenticated'
     and nullif(auth.jwt()->>'sub', '') is not null
     and not coalesce((auth.jwt()->>'is_anonymous')::boolean, false);
end;
$$;
revoke all on function public.fitora_is_authenticated() from public;
grant execute on function public.fitora_is_authenticated() to anon, authenticated;

create or replace function public.fitora_is_verified_user() returns boolean
language plpgsql stable set search_path = '' as $$
begin
  return public.fitora_is_authenticated()
     and coalesce((auth.jwt()->>'email_verified')::boolean, false);
end;
$$;
revoke all on function public.fitora_is_verified_user() from public;
grant execute on function public.fitora_is_verified_user() to anon, authenticated;

create or replace function public.fitora_current_firebase_uid() returns text
language plpgsql stable set search_path = '' as $$
begin
  if not public.fitora_is_authenticated() then
    return null;
  end if;
  return nullif(auth.jwt()->>'sub', '');
end;
$$;
revoke all on function public.fitora_current_firebase_uid() from public;
grant execute on function public.fitora_current_firebase_uid() to anon, authenticated;

create or replace function public.fitora_staff_role() returns text
language plpgsql stable security definer set search_path = '' as $$
declare
  v_uid text;
  v_role text;
begin
  if not public.fitora_is_verified_user() then
    return null;
  end if;
  v_uid := nullif(auth.jwt()->>'sub', '');
  if v_uid is null then
    return null;
  end if;
  if coalesce((auth.jwt()->>'superAdmin')::boolean, false) then
    return 'super_admin';
  end if;
  if coalesce((auth.jwt()->>'admin')::boolean, false) then
    return 'admin';
  end if;
  select sr.role into v_role
    from public.profiles p
    join public.staff_roles sr on sr.user_id = p.id
    where p.firebase_uid = v_uid;
  return v_role;
end;
$$;
-- Grant to anon so public catalog RLS policies calling fitora_is_staff() do not
-- raise 42501; the function immediately returns null when unauthenticated.
revoke all on function public.fitora_staff_role() from public;
grant execute on function public.fitora_staff_role() to anon, authenticated;

create or replace function public.fitora_is_staff() returns boolean
language sql stable set search_path = '' as $$
  select public.fitora_staff_role() is not null;
$$;
revoke all on function public.fitora_is_staff() from public;
grant execute on function public.fitora_is_staff() to anon, authenticated;

create or replace function public.fitora_can_manage_catalog() returns boolean
language sql stable set search_path = '' as $$
  select public.fitora_staff_role() in ('super_admin', 'admin', 'product_manager');
$$;
revoke all on function public.fitora_can_manage_catalog() from public, anon;
grant execute on function public.fitora_can_manage_catalog() to authenticated;

create or replace function public.fitora_can_manage_inventory() returns boolean
language sql stable set search_path = '' as $$
  select public.fitora_staff_role() in ('super_admin', 'admin', 'product_manager', 'inventory_manager');
$$;
revoke all on function public.fitora_can_manage_inventory() from public, anon;
grant execute on function public.fitora_can_manage_inventory() to authenticated;

create or replace function public.fitora_can_manage_orders() returns boolean
language sql stable set search_path = '' as $$
  select public.fitora_staff_role() in ('super_admin', 'admin', 'order_manager');
$$;
revoke all on function public.fitora_can_manage_orders() from public, anon;
grant execute on function public.fitora_can_manage_orders() to authenticated;

create or replace function public.fitora_can_manage_messages() returns boolean
language sql stable set search_path = '' as $$
  select public.fitora_staff_role() in ('super_admin', 'admin', 'order_manager', 'customer_support');
$$;
revoke all on function public.fitora_can_manage_messages() from public, anon;
grant execute on function public.fitora_can_manage_messages() to authenticated;

-- ============================================================================
-- 3. RESTORE INITPLAN CACHING & FIX POLICY BUGS INTRODUCED IN 20261231163000
-- ============================================================================
drop policy if exists categories_public_read on public.categories;
create policy categories_public_read on public.categories for select to anon, authenticated
  using (is_active or (select public.fitora_is_staff()));

drop policy if exists products_public_read on public.products;
create policy products_public_read on public.products for select to anon, authenticated
  using (is_active or (select public.fitora_is_staff()));

drop policy if exists images_public_read on public.product_images;
create policy images_public_read on public.product_images for select to anon, authenticated
  using (exists (
    select 1 from public.products p
    where p.id = product_id and (p.is_active or (select public.fitora_is_staff()))
  ));

drop policy if exists variants_public_read on public.product_variants;
create policy variants_public_read on public.product_variants for select to anon, authenticated
  using (exists (
    select 1 from public.products p
    where p.id = product_id and (p.is_active or (select public.fitora_is_staff()))
  ));

drop policy if exists profile_read_own on public.profiles;
create policy profile_read_own on public.profiles for select to authenticated
  using (
    firebase_uid = (select public.fitora_current_firebase_uid())
    or (select public.fitora_can_manage_messages())
  );

drop policy if exists orders_owner_or_staff_read on public.orders;
create policy orders_owner_or_staff_read on public.orders for select to authenticated
  using (
    user_id = (select id from public.profiles where firebase_uid = (select public.fitora_current_firebase_uid()))
    or (select public.fitora_can_manage_orders())
  );

drop policy if exists order_items_owner_or_staff_read on public.order_items;
create policy order_items_owner_or_staff_read on public.order_items for select to authenticated
  using (exists (
    select 1 from public.orders o
    where o.id = order_id
      and (
        o.user_id = (select id from public.profiles where firebase_uid = (select public.fitora_current_firebase_uid()))
        or (select public.fitora_can_manage_orders())
      )
  ));

drop policy if exists messages_customer_read on public.messages;
create policy messages_customer_read on public.messages for select to authenticated
  using (
    user_id = (select id from public.profiles where firebase_uid = (select public.fitora_current_firebase_uid()))
    or (select public.fitora_can_manage_messages())
  );

-- Fix: enforce order_id belongs to messages.user_id for BOTH customer and staff
drop policy if exists messages_sender_insert on public.messages;
create policy messages_sender_insert on public.messages for insert to authenticated
  with check (
    (
      user_id = (select id from public.profiles where firebase_uid = (select public.fitora_current_firebase_uid()))
      and sender_kind = 'customer'
      and (sender_id is null or sender_id = messages.user_id)
      and (order_id is null or exists (
        select 1 from public.orders o
        where o.id = messages.order_id and o.user_id = messages.user_id
      ))
    )
    or (
      (select public.fitora_can_manage_messages())
      and sender_kind = 'staff'
      and (sender_id is null or sender_id = (select id from public.profiles where firebase_uid = (select public.fitora_current_firebase_uid())))
      and (order_id is null or exists (
        select 1 from public.orders o
        where o.id = messages.order_id and o.user_id = messages.user_id
      ))
    )
  );

-- Allow inventory_manager to read their own staff_roles row if needed, never edit
drop policy if exists staff_roles_staff_read on public.staff_roles;
create policy staff_roles_staff_read on public.staff_roles for select to authenticated
  using (
    (select public.fitora_is_staff())
    or user_id = (select id from public.profiles where firebase_uid = (select public.fitora_current_firebase_uid()))
  );

-- ============================================================================
-- 4. INVENTORY AUDIT HISTORY & INVENTORY MANAGER PERMISSIONS
-- ============================================================================
create table if not exists public.inventory_movements (
  id uuid primary key default gen_random_uuid(),
  variant_id uuid not null references public.product_variants(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  order_id uuid references public.orders(id) on delete set null,
  actor_id uuid references public.profiles(id) on delete set null,
  delta integer not null,
  previous_stock integer not null check (previous_stock >= 0),
  new_stock integer not null check (new_stock >= 0),
  reason text not null check (length(trim(reason)) between 1 and 120),
  created_at timestamptz not null default now()
);

create index if not exists inventory_movements_variant_id_idx
  on public.inventory_movements (variant_id, created_at desc);
create index if not exists inventory_movements_product_id_idx
  on public.inventory_movements (product_id, created_at desc);
create index if not exists inventory_movements_order_id_idx
  on public.inventory_movements (order_id) where order_id is not null;
create index if not exists inventory_movements_actor_id_idx
  on public.inventory_movements (actor_id) where actor_id is not null;

alter table public.inventory_movements enable row level security;
revoke insert, update, delete on table public.inventory_movements from anon, authenticated;
grant select on table public.inventory_movements to authenticated;

drop policy if exists inventory_movements_staff_read on public.inventory_movements;
create policy inventory_movements_staff_read on public.inventory_movements for select to authenticated
  using ((select public.fitora_can_manage_inventory()));

-- Allow inventory managers to update stock AND confirm real stock counts,
-- while still protecting pricing, SKU, size, color, product_id, and created_at.
create or replace function public.fitora_protect_inventory_variant_fields() returns trigger
language plpgsql set search_path = '' as $$
begin
  if public.fitora_staff_role() = 'inventory_manager' and
     (new.product_id, new.sku, new.size, new.color, new.price_bdt, new.created_at)
     is distinct from
     (old.product_id, old.sku, old.size, old.color, old.price_bdt, old.created_at) then
    raise exception 'Inventory managers may only change stock quantities and confirmation' using errcode = '42501';
  end if;
  return new;
end;
$$;

-- Automatic audit trail for every stock change (checkout, cancellation, staff edits)
create or replace function public.fitora_log_inventory_movement() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_actor_id uuid;
  v_reason text;
  v_order_id uuid;
begin
  if tg_op = 'UPDATE' and new.stock = old.stock then
    return new;
  end if;
  if tg_op = 'INSERT' and new.stock = 0 then
    return new;
  end if;

  select id into v_actor_id
    from public.profiles
    where firebase_uid = public.fitora_current_firebase_uid();

  v_reason := coalesce(nullif(current_setting('fitora.inventory_reason', true), ''), case when tg_op = 'INSERT' then 'initial_stock' else 'manual_adjustment' end);
  begin
    v_order_id := nullif(current_setting('fitora.inventory_order_id', true), '')::uuid;
  exception when invalid_text_representation then
    v_order_id := null;
  end;

  insert into public.inventory_movements (
    variant_id, product_id, order_id, actor_id, delta, previous_stock, new_stock, reason
  ) values (
    new.id,
    new.product_id,
    v_order_id,
    v_actor_id,
    case when tg_op = 'INSERT' then new.stock else new.stock - old.stock end,
    case when tg_op = 'INSERT' then 0 else old.stock end,
    new.stock,
    left(v_reason, 120)
  );
  return new;
end;
$$;
revoke all on function public.fitora_log_inventory_movement() from public, anon, authenticated;

drop trigger if exists fitora_log_inventory_movement on public.product_variants;
create trigger fitora_log_inventory_movement
  after insert or update of stock on public.product_variants
  for each row execute function public.fitora_log_inventory_movement();

-- ============================================================================
-- 5. REVIEWS: VERIFIED PURCHASE & MODERATION
-- ============================================================================
alter table public.product_reviews
  add column if not exists is_approved boolean not null default true,
  add column if not exists verified_purchase boolean not null default false;

create index if not exists product_reviews_product_approved_idx
  on public.product_reviews (product_id, created_at desc)
  where is_approved = true;

-- Trigger automatically computes verified_purchase; clients cannot spoof it
create or replace function public.fitora_prepare_review() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.body is not null then
    new.body := nullif(left(trim(new.body), 2000), '');
  end if;
  -- Non-staff users cannot self-approve a hidden review
  if tg_op = 'INSERT' then
    new.is_approved := true;
  elsif tg_op = 'UPDATE' and not public.fitora_can_manage_messages() then
    new.is_approved := old.is_approved;
  end if;
  new.verified_purchase := exists (
    select 1
    from public.orders o
    join public.order_items oi on oi.order_id = o.id
    join public.product_variants pv on pv.id = oi.variant_id
    where o.user_id = new.user_id
      and pv.product_id = new.product_id
      and o.status <> 'cancelled'
      and (o.status = 'delivered' or o.payment_status = 'paid')
  );
  return new;
end;
$$;
revoke all on function public.fitora_prepare_review() from public, anon, authenticated;

drop trigger if exists fitora_prepare_review on public.product_reviews;
create trigger fitora_prepare_review
  before insert or update on public.product_reviews
  for each row execute function public.fitora_prepare_review();

drop policy if exists reviews_public_read on public.product_reviews;
create policy reviews_public_read on public.product_reviews for select to anon, authenticated
  using (
    is_approved = true
    or user_id = (select id from public.profiles where firebase_uid = (select public.fitora_current_firebase_uid()))
    or (select public.fitora_can_manage_messages())
  );

drop policy if exists reviews_staff_delete on public.product_reviews;
create policy reviews_staff_delete on public.product_reviews for delete to authenticated
  using ((select public.fitora_can_manage_messages()));

-- ============================================================================
-- 6. HARDEN PROFILE, MESSAGE, CHECKOUT, ORDER & COD PAYMENT RPCS
-- ============================================================================
create or replace function public.fitora_ensure_profile() returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_uid text;
  v_id uuid;
begin
  if not public.fitora_is_verified_user() then
    raise exception 'Verified authentication required' using errcode = '42501';
  end if;
  v_uid := nullif(auth.jwt()->>'sub', '');
  if v_uid is null or length(v_uid) > 128 then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  insert into public.profiles (firebase_uid, full_name)
    values (v_uid, nullif(left(coalesce(auth.jwt()->>'name', ''), 100), ''))
    on conflict (firebase_uid) do update
      set full_name = coalesce(public.profiles.full_name, excluded.full_name)
    returning id into v_id;
  return v_id;
end;
$$;
revoke all on function public.fitora_ensure_profile() from public, anon;
grant execute on function public.fitora_ensure_profile() to authenticated;

-- Check active category as well as active product, require verified email, and
-- record inventory movement context.
create or replace function public.fitora_create_cod_order(
  p_shipping_address jsonb,
  p_delivery_zone text,
  p_items jsonb
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_uid text := nullif(auth.jwt()->>'sub', '');
  v_user_id uuid;
  v_order_id uuid;
  v_shipping numeric(12,2);
  v_subtotal numeric(12,2) := 0;
  v_stock integer;
  v_stock_confirmed boolean;
  v_price numeric(12,2);
  v_size text;
  v_color text;
  v_name text;
  v_lines jsonb := '[]'::jsonb;
  v_line record;
begin
  if not public.fitora_is_verified_user() or v_uid is null then
    raise exception 'Verified authentication required' using errcode = '42501';
  end if;
  select id into v_user_id from public.profiles where firebase_uid = v_uid;
  if not found then
    raise exception 'Customer profile is not ready';
  end if;
  if p_shipping_address is null or jsonb_typeof(p_shipping_address) <> 'object'
     or coalesce(length(trim(p_shipping_address->>'recipient_name')), 0) not between 2 and 100
     or coalesce((p_shipping_address->>'phone') !~ '^(\+8801|01)[3-9][0-9]{8}$', true)
     or coalesce(length(trim(p_shipping_address->>'address_line')), 0) not between 5 and 250
     or coalesce(length(trim(p_shipping_address->>'city')), 0) not between 2 and 100
     or coalesce(length(trim(p_shipping_address->>'district')), 0) > 100 then
    raise exception 'A valid shipping address is required';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 50 then
    raise exception 'Choose between 1 and 50 cart items';
  end if;
  if exists (
    select 1 from jsonb_to_recordset(p_items) as x(variant_id uuid, quantity integer)
    where x.variant_id is null or x.quantity is null or x.quantity not between 1 and 20
  ) then
    raise exception 'Invalid item quantity or variant';
  end if;
  if exists (
    select 1 from jsonb_to_recordset(p_items) as x(variant_id uuid, quantity integer)
    group by x.variant_id having sum(x.quantity) > 20
  ) then
    raise exception 'Maximum quantity per variant is 20';
  end if;

  select fee_bdt into v_shipping from public.delivery_zones where code = p_delivery_zone;
  if not found then
    raise exception 'Unknown delivery zone';
  end if;

  perform set_config('fitora.inventory_reason', 'order_placed', true);

  for v_line in
    select x.variant_id, sum(x.quantity)::integer as quantity
    from jsonb_to_recordset(p_items) as x(variant_id uuid, quantity integer)
    group by x.variant_id
    order by x.variant_id
  loop
    select v.stock, v.stock_confirmed, v.price_bdt, v.size, v.color, p.name
      into v_stock, v_stock_confirmed, v_price, v_size, v_color, v_name
      from public.product_variants v
      join public.products p on p.id = v.product_id
      join public.categories c on c.id = p.category_id
      where v.id = v_line.variant_id
        and p.is_active
        and c.is_active
      for update of v;
    if not found or not v_stock_confirmed or v_stock < v_line.quantity then
      raise exception 'A selected item has unconfirmed or insufficient stock';
    end if;
    v_subtotal := v_subtotal + v_price * v_line.quantity;
    update public.product_variants set stock = stock - v_line.quantity where id = v_line.variant_id;
    v_lines := v_lines || jsonb_build_array(jsonb_build_object(
      'variant_id', v_line.variant_id,
      'product_name', v_name,
      'size', v_size,
      'color', v_color,
      'unit_price_bdt', v_price,
      'quantity', v_line.quantity
    ));
  end loop;

  insert into public.orders (user_id, status, shipping_address, subtotal_bdt, shipping_bdt, payment_method, payment_status)
    values (
      v_user_id,
      'pending',
      p_shipping_address || jsonb_build_object('delivery_zone', p_delivery_zone),
      v_subtotal,
      v_shipping,
      'cash_on_delivery',
      'pending'
    ) returning id into v_order_id;

  insert into public.order_items (order_id, variant_id, product_name, size, color, unit_price_bdt, quantity)
    select v_order_id, x.variant_id, x.product_name, x.size, x.color, x.unit_price_bdt, x.quantity
    from jsonb_to_recordset(v_lines) as x(variant_id uuid, product_name text, size text, color text, unit_price_bdt numeric, quantity integer);

  return v_order_id;
end;
$$;
revoke all on function public.fitora_create_cod_order(jsonb, text, jsonb) from public, anon, authenticated;

-- Guard idempotency wrapper against cross-payment-method request ID reuse
create or replace function public.fitora_create_cod_order_once(
  p_request_id uuid,
  p_shipping_address jsonb,
  p_delivery_zone text,
  p_items jsonb
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_uid text := nullif(auth.jwt()->>'sub', '');
  v_user_id uuid;
  v_order_id uuid;
  v_method text;
begin
  if not public.fitora_is_verified_user() or v_uid is null then
    raise exception 'Verified authentication required' using errcode = '42501';
  end if;
  if p_request_id is null then
    raise exception 'Checkout request ID is required' using errcode = '22023';
  end if;
  select id into v_user_id from public.profiles where firebase_uid = v_uid;
  if not found then
    raise exception 'Customer profile is not ready' using errcode = '42501';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtext(v_uid), pg_catalog.hashtext(p_request_id::text)
  );
  select id, payment_method into v_order_id, v_method
    from public.orders
    where user_id = v_user_id and client_request_id = p_request_id;
  if found then
    if v_method <> 'cash_on_delivery' then
      raise exception 'This request ID already belongs to another payment method' using errcode = '22023';
    end if;
    return v_order_id;
  end if;
  v_order_id := public.fitora_create_cod_order(p_shipping_address, p_delivery_zone, p_items);
  update public.orders set client_request_id = p_request_id where id = v_order_id;
  return v_order_id;
end;
$$;
revoke all on function public.fitora_create_cod_order_once(uuid, jsonb, text, jsonb) from public, anon;
grant execute on function public.fitora_create_cod_order_once(uuid, jsonb, text, jsonb) to authenticated;

-- Record inventory movement context on staff order cancellation
create or replace function public.fitora_update_order_status(
  p_order_id uuid,
  p_expected_status text,
  p_next_status text
) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_current_status text;
  v_item record;
begin
  if not public.fitora_can_manage_orders() then
    raise exception 'Order manager access required' using errcode = '42501';
  end if;
  select status into v_current_status from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'Order not found' using errcode = 'P0002';
  end if;
  if v_current_status is distinct from p_expected_status then
    raise exception 'Order status changed. Refresh and try again.' using errcode = '40001';
  end if;
  if not (
    (v_current_status = 'pending' and p_next_status in ('confirmed', 'cancelled')) or
    (v_current_status = 'confirmed' and p_next_status in ('processing', 'cancelled')) or
    (v_current_status = 'processing' and p_next_status in ('shipped', 'cancelled')) or
    (v_current_status = 'shipped' and p_next_status = 'delivered')
  ) then
    raise exception 'This order status transition is unavailable' using errcode = '22023';
  end if;
  if p_next_status = 'cancelled' then
    perform set_config('fitora.inventory_reason', 'order_cancelled', true);
    perform set_config('fitora.inventory_order_id', p_order_id::text, true);
    for v_item in
      select variant_id, quantity
      from public.order_items
      where order_id = p_order_id and variant_id is not null
      order by variant_id
    loop
      update public.product_variants set stock = stock + v_item.quantity where id = v_item.variant_id;
    end loop;
  end if;
  update public.orders set status = p_next_status where id = p_order_id;
  return p_next_status;
end;
$$;
revoke all on function public.fitora_update_order_status(uuid, text, text) from public, anon;
grant execute on function public.fitora_update_order_status(uuid, text, text) to authenticated;

-- Allow customers to cancel their own pending, unpaid order atomically
create or replace function public.fitora_cancel_own_order(p_order_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_uid text := public.fitora_current_firebase_uid();
  v_user_id uuid;
  v_status text;
  v_payment_status text;
  v_item record;
begin
  if not public.fitora_is_verified_user() or v_uid is null then
    raise exception 'Verified authentication required' using errcode = '42501';
  end if;
  select id into v_user_id from public.profiles where firebase_uid = v_uid;
  if not found then
    raise exception 'Customer profile is not ready' using errcode = '42501';
  end if;
  select status, payment_status into v_status, v_payment_status
    from public.orders
    where id = p_order_id and user_id = v_user_id
    for update;
  if not found then
    raise exception 'Order not found' using errcode = 'P0002';
  end if;
  if v_status <> 'pending' or v_payment_status = 'paid' then
    raise exception 'Only pending unpaid orders can be cancelled' using errcode = '22023';
  end if;
  perform set_config('fitora.inventory_reason', 'customer_cancelled', true);
  perform set_config('fitora.inventory_order_id', p_order_id::text, true);
  for v_item in
    select variant_id, quantity
    from public.order_items
    where order_id = p_order_id and variant_id is not null
    order by variant_id
  loop
    update public.product_variants set stock = stock + v_item.quantity where id = v_item.variant_id;
  end loop;
  update public.orders set status = 'cancelled' where id = p_order_id;
  return 'cancelled';
end;
$$;
revoke all on function public.fitora_cancel_own_order(uuid) from public, anon;
grant execute on function public.fitora_cancel_own_order(uuid) to authenticated;

-- Allow order managers to confirm cash receipt ONLY for delivered COD orders
create or replace function public.fitora_mark_cod_paid(p_order_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.fitora_can_manage_orders() then
    raise exception 'Order manager access required' using errcode = '42501';
  end if;
  update public.orders
    set payment_status = 'paid', paid_at = now()
    where id = p_order_id
      and payment_method = 'cash_on_delivery'
      and status = 'delivered'
      and payment_status = 'pending';
  if not found then
    raise exception 'Only delivered pending cash-on-delivery orders can be marked paid' using errcode = '22023';
  end if;
end;
$$;
revoke all on function public.fitora_mark_cod_paid(uuid) from public, anon;
grant execute on function public.fitora_mark_cod_paid(uuid) to authenticated;

-- Tighten fitora_update_order_tracking and fitora_mark_messages_read checks
create or replace function public.fitora_update_order_tracking(
  p_order_id uuid, p_carrier text, p_number text, p_url text
) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.fitora_can_manage_orders() then
    raise exception 'Order manager access required' using errcode = '42501';
  end if;
  if nullif(trim(p_carrier), '') is null or length(trim(p_carrier)) > 80 or
     nullif(trim(p_number), '') is null or length(trim(p_number)) > 120 or
     (p_url is not null and (length(p_url) > 2048 or p_url !~ '^https://')) then
    raise exception 'Enter a valid carrier and tracking number; tracking links must use HTTPS' using errcode = '22023';
  end if;
  update public.orders
    set tracking_carrier = trim(p_carrier),
        tracking_number = trim(p_number),
        tracking_url = nullif(trim(p_url), '')
    where id = p_order_id and status in ('shipped', 'delivered');
  if not found then
    raise exception 'Only shipped or delivered orders can have tracking details' using errcode = '22023';
  end if;
end;
$$;
revoke all on function public.fitora_update_order_tracking(uuid, text, text, text) from public, anon;
grant execute on function public.fitora_update_order_tracking(uuid, text, text, text) to authenticated;

create or replace function public.fitora_mark_messages_read(p_customer_id uuid) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_uid text := public.fitora_current_firebase_uid();
  v_reader uuid;
  v_count integer;
begin
  if not public.fitora_is_verified_user() or v_uid is null then
    raise exception 'Verified authentication required' using errcode = '42501';
  end if;
  select id into v_reader from public.profiles where firebase_uid = v_uid;
  if not found then return 0; end if;
  if public.fitora_can_manage_messages() then
    update public.messages set staff_read_at = now()
      where user_id = p_customer_id and sender_kind = 'customer' and staff_read_at is null;
  else
    if p_customer_id <> v_reader then
      raise exception 'Not allowed' using errcode = '42501';
    end if;
    update public.messages set customer_read_at = now()
      where user_id = v_reader and sender_kind = 'staff' and customer_read_at is null;
  end if;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;
revoke all on function public.fitora_mark_messages_read(uuid) from public, anon;
grant execute on function public.fitora_mark_messages_read(uuid) to authenticated;

-- Tighten staff role assignment/listing to require verified superAdmin JWT
create or replace function public.fitora_assign_staff_role(p_firebase_uid text, p_role text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_user_id uuid;
begin
  if not public.fitora_is_verified_user() or not coalesce((auth.jwt()->>'superAdmin')::boolean, false) then
    raise exception 'Super-admin access required' using errcode = '42501';
  end if;
  if p_firebase_uid is null or length(trim(p_firebase_uid)) not between 1 and 128 or
     p_role not in ('customer', 'product_manager', 'inventory_manager', 'order_manager', 'customer_support') then
    raise exception 'Choose a valid account and staff role' using errcode = '22023';
  end if;
  select id into v_user_id from public.profiles where firebase_uid = trim(p_firebase_uid);
  if not found then
    raise exception 'The account must sign in once before staff access can be assigned' using errcode = 'P0002';
  end if;
  if p_role = 'customer' then
    delete from public.staff_roles where user_id = v_user_id;
  else
    insert into public.staff_roles (user_id, role) values (v_user_id, p_role)
      on conflict (user_id) do update set role = excluded.role;
  end if;
end;
$$;
revoke all on function public.fitora_assign_staff_role(text, text) from public, anon;
grant execute on function public.fitora_assign_staff_role(text, text) to authenticated;

create or replace function public.fitora_list_staff_profiles()
returns table(user_id uuid, firebase_uid text, full_name text, role text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.fitora_is_verified_user() or not coalesce((auth.jwt()->>'superAdmin')::boolean, false) then
    raise exception 'Super-admin access required' using errcode = '42501';
  end if;
  return query
    select p.id, p.firebase_uid, p.full_name, coalesce(sr.role, 'customer')
    from public.profiles p
    left join public.staff_roles sr on sr.user_id = p.id
    order by p.created_at desc
    limit 500;
end;
$$;
revoke all on function public.fitora_list_staff_profiles() from public, anon;
grant execute on function public.fitora_list_staff_profiles() to authenticated;

notify pgrst, 'reload schema';
commit;
