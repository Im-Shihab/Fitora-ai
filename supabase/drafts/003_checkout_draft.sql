-- DRAFT ONLY. This is not a deployable migration.
-- Delivery rates are illustrative. No online payment processing is included.
begin;

create table public.delivery_zones (
  code text primary key,
  label text not null,
  fee_bdt numeric(12,2) not null check (fee_bdt >= 0)
);

insert into public.delivery_zones (code, label, fee_bdt) values
  ('dhaka', 'Dhaka city', 70),
  ('outside-dhaka', 'Outside Dhaka', 130);

alter table public.orders
  add column payment_method text not null default 'cash_on_delivery'
    check (payment_method in ('cash_on_delivery', 'online')),
  add column payment_status text not null default 'pending'
    check (payment_status in ('pending', 'paid', 'failed'));

-- The caller supplies the customer ID in this data-model draft.
-- Only cash-on-delivery orders are created by this draft function.
create function public.draft_create_cod_order(
  p_user_id uuid,
  p_shipping_address jsonb,
  p_delivery_zone text,
  p_items jsonb
) returns uuid
language plpgsql
as $$
declare
  v_order_id uuid;
  v_shipping numeric(12,2);
  v_subtotal numeric(12,2) := 0;
  v_stock integer;
  v_price numeric(12,2);
  v_size text;
  v_color text;
  v_name text;
  v_lines jsonb := '[]'::jsonb;
  v_line record;
begin
  if p_shipping_address is null or jsonb_typeof(p_shipping_address) <> 'object'
     or coalesce(trim(p_shipping_address->>'recipient_name'), '') = ''
     or coalesce(trim(p_shipping_address->>'phone'), '') = ''
     or coalesce(trim(p_shipping_address->>'address_line'), '') = ''
     or coalesce(trim(p_shipping_address->>'city'), '') = '' then
    raise exception 'A complete shipping address is required';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' then
    raise exception 'Items must be an array';
  end if;
  if jsonb_array_length(p_items) = 0 then
    raise exception 'At least one item is required';
  end if;
  if exists (
    select 1 from jsonb_to_recordset(p_items) as x(variant_id uuid, quantity integer)
    where x.variant_id is null or x.quantity is null or x.quantity < 1
  ) then
    raise exception 'Invalid item quantity or variant';
  end if;

  select fee_bdt into v_shipping from public.delivery_zones where code = p_delivery_zone;
  if not found then raise exception 'Unknown delivery zone'; end if;

  -- Lock variants in a consistent order and combine repeated variant entries.
  for v_line in
    select x.variant_id, sum(x.quantity) as quantity
    from jsonb_to_recordset(p_items) as x(variant_id uuid, quantity integer)
    group by x.variant_id order by x.variant_id
  loop
    select v.stock, v.price_bdt, v.size, v.color, p.name
      into v_stock, v_price, v_size, v_color, v_name
    from public.product_variants v
    join public.products p on p.id = v.product_id
    where v.id = v_line.variant_id and p.is_active
    for update of v;
    if not found or v_stock < v_line.quantity then
      raise exception 'A selected variant is unavailable or has insufficient stock';
    end if;
    v_subtotal := v_subtotal + v_price * v_line.quantity;
    update public.product_variants set stock = stock - v_line.quantity
      where id = v_line.variant_id;
    v_lines := v_lines || jsonb_build_array(jsonb_build_object(
      'variant_id', v_line.variant_id, 'product_name', v_name,
      'size', v_size, 'color', v_color, 'unit_price_bdt', v_price,
      'quantity', v_line.quantity
    ));
  end loop;

  insert into public.orders (user_id, status, shipping_address, subtotal_bdt, shipping_bdt, payment_method, payment_status)
    values (p_user_id, 'pending', p_shipping_address || jsonb_build_object('delivery_zone', p_delivery_zone),
      v_subtotal, v_shipping, 'cash_on_delivery', 'pending')
    returning id into v_order_id;
  insert into public.order_items (order_id, variant_id, product_name, size, color, unit_price_bdt, quantity)
    select v_order_id, x.variant_id, x.product_name, x.size, x.color, x.unit_price_bdt, x.quantity
    from jsonb_to_recordset(v_lines) as x(
      variant_id uuid, product_name text, size text, color text, unit_price_bdt numeric, quantity integer
    );
  return v_order_id;
end;
$$;

commit;
