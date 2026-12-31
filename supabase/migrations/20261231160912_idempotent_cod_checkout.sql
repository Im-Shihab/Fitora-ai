-- Give each checkout attempt a stable, customer-scoped idempotency key so a
-- retry after a network timeout cannot reserve stock or create another order.
begin;

alter table public.orders add column if not exists client_request_id uuid;
create unique index if not exists orders_user_client_request_id_uidx
  on public.orders(user_id, client_request_id)
  where client_request_id is not null;

create or replace function public.fitora_create_cod_order_once(
  p_request_id uuid,
  p_shipping_address jsonb,
  p_delivery_zone text,
  p_items jsonb
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid text := auth.jwt()->>'sub';
  v_user_id uuid;
  v_order_id uuid;
begin
  if auth.role() <> 'authenticated' or v_uid is null then
    raise exception 'Authentication required' using errcode = '42501';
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
  select id into v_order_id from public.orders
    where user_id = v_user_id and client_request_id = p_request_id;
  if found then return v_order_id; end if;

  v_order_id := public.fitora_create_cod_order(p_shipping_address, p_delivery_zone, p_items);
  update public.orders set client_request_id = p_request_id where id = v_order_id;
  return v_order_id;
end;
$$;

revoke all on function public.fitora_create_cod_order(jsonb, text, jsonb) from public, anon, authenticated;
revoke all on function public.fitora_create_cod_order_once(uuid, jsonb, text, jsonb) from public, anon;
grant execute on function public.fitora_create_cod_order_once(uuid, jsonb, text, jsonb) to authenticated;

notify pgrst, 'reload schema';
commit;
