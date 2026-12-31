-- Staff order transitions must be validated by Postgres. Cancellation restores
-- the reserved variant stock exactly once in the same transaction.
begin;

drop policy if exists orders_staff_update on public.orders;
revoke update on public.orders from anon, authenticated;
revoke update(status) on public.orders from authenticated;

create or replace function public.fitora_update_order_status(
  p_order_id uuid,
  p_expected_status text,
  p_next_status text
) returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_current_status text;
  v_item record;
begin
  if auth.role() <> 'authenticated' or not public.fitora_is_staff() then
    raise exception 'Staff access required' using errcode = '42501';
  end if;

  select status into v_current_status
    from public.orders
    where id = p_order_id
    for update;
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
    for v_item in
      select variant_id, quantity
        from public.order_items
        where order_id = p_order_id and variant_id is not null
        order by variant_id
    loop
      update public.product_variants
        set stock = stock + v_item.quantity
        where id = v_item.variant_id;
    end loop;
  end if;

  update public.orders set status = p_next_status where id = p_order_id;
  return p_next_status;
end;
$$;

revoke all on function public.fitora_update_order_status(uuid, text, text) from public, anon;
grant execute on function public.fitora_update_order_status(uuid, text, text) to authenticated;

notify pgrst, 'reload schema';
commit;
