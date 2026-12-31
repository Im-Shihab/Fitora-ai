-- Keep Firebase claim lookups behind stable non-inlined helpers for RLS, and
-- index message foreign keys used by joins and lifecycle operations.
begin;

create or replace function public.fitora_current_firebase_uid() returns text
language plpgsql stable set search_path = '' as $$
begin
  return auth.jwt()->>'sub';
end;
$$;
revoke all on function public.fitora_current_firebase_uid() from public, anon;
grant execute on function public.fitora_current_firebase_uid() to authenticated;

create or replace function public.fitora_is_staff() returns boolean
language plpgsql stable set search_path = '' as $$
begin
  return coalesce((auth.jwt()->>'staff')::boolean, false)
      or coalesce((auth.jwt()->>'admin')::boolean, false)
      or coalesce((auth.jwt()->>'superAdmin')::boolean, false);
end;
$$;

drop policy if exists addresses_owner_all on public.addresses;
create policy addresses_owner_all on public.addresses for all to authenticated
  using (user_id = (select id from public.profiles where firebase_uid = (select public.fitora_current_firebase_uid())))
  with check (user_id = (select id from public.profiles where firebase_uid = (select public.fitora_current_firebase_uid())));

drop policy if exists cart_owner_all on public.cart_items;
create policy cart_owner_all on public.cart_items for all to authenticated
  using (user_id = (select id from public.profiles where firebase_uid = (select public.fitora_current_firebase_uid())))
  with check (user_id = (select id from public.profiles where firebase_uid = (select public.fitora_current_firebase_uid())));

drop policy if exists profile_insert_own on public.profiles;
create policy profile_insert_own on public.profiles for insert to authenticated
  with check (firebase_uid = (select public.fitora_current_firebase_uid()));
drop policy if exists profile_read_own on public.profiles;
create policy profile_read_own on public.profiles for select to authenticated
  using (firebase_uid = (select public.fitora_current_firebase_uid()) or (select public.fitora_is_staff()));
drop policy if exists profile_update_own on public.profiles;
create policy profile_update_own on public.profiles for update to authenticated
  using (firebase_uid = (select public.fitora_current_firebase_uid()))
  with check (firebase_uid = (select public.fitora_current_firebase_uid()));

drop policy if exists wishlist_owner_all on public.wishlist_items;
create policy wishlist_owner_all on public.wishlist_items for all to authenticated
  using (user_id = (select id from public.profiles where firebase_uid = (select public.fitora_current_firebase_uid())))
  with check (user_id = (select id from public.profiles where firebase_uid = (select public.fitora_current_firebase_uid())));

drop policy if exists orders_owner_or_staff_read on public.orders;
create policy orders_owner_or_staff_read on public.orders for select to authenticated
  using (user_id = (select id from public.profiles where firebase_uid = (select public.fitora_current_firebase_uid()))
    or (select public.fitora_is_staff()));
drop policy if exists order_items_owner_or_staff_read on public.order_items;
create policy order_items_owner_or_staff_read on public.order_items for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_id
    and (o.user_id = (select id from public.profiles where firebase_uid = (select public.fitora_current_firebase_uid()))
      or (select public.fitora_is_staff()))));

drop policy if exists reviews_owner_write on public.product_reviews;
create policy reviews_owner_write on public.product_reviews for insert to authenticated
  with check (user_id = (select id from public.profiles where firebase_uid = (select public.fitora_current_firebase_uid())));
drop policy if exists reviews_owner_edit on public.product_reviews;
create policy reviews_owner_edit on public.product_reviews for update to authenticated
  using (user_id = (select id from public.profiles where firebase_uid = (select public.fitora_current_firebase_uid())))
  with check (user_id = (select id from public.profiles where firebase_uid = (select public.fitora_current_firebase_uid())));
drop policy if exists reviews_owner_delete on public.product_reviews;
create policy reviews_owner_delete on public.product_reviews for delete to authenticated
  using (user_id = (select id from public.profiles where firebase_uid = (select public.fitora_current_firebase_uid())));

drop policy if exists views_owner_all on public.product_views;
create policy views_owner_all on public.product_views for all to authenticated
  using (user_id = (select id from public.profiles where firebase_uid = (select public.fitora_current_firebase_uid())))
  with check (user_id = (select id from public.profiles where firebase_uid = (select public.fitora_current_firebase_uid())));

drop policy if exists messages_customer_read on public.messages;
create policy messages_customer_read on public.messages for select to authenticated
  using (user_id = (select id from public.profiles where firebase_uid = (select public.fitora_current_firebase_uid()))
    or (select public.fitora_is_staff()));
drop policy if exists messages_sender_insert on public.messages;
create policy messages_sender_insert on public.messages for insert to authenticated
  with check (
    (user_id = (select id from public.profiles where firebase_uid = (select public.fitora_current_firebase_uid()))
      and sender_kind = 'customer'
      and (sender_id is null or sender_id = user_id)
      and (order_id is null or exists (select 1 from public.orders o where o.id = messages.order_id and o.user_id = messages.user_id)))
    or ((select public.fitora_is_staff()) and sender_kind = 'staff'
      and (sender_id is null or sender_id = (select id from public.profiles where firebase_uid = (select public.fitora_current_firebase_uid())))
      and (order_id is null or exists (select 1 from public.orders o where o.id = messages.order_id and o.user_id = messages.user_id)))
  );

create index if not exists messages_order_id_idx on public.messages(order_id);
create index if not exists messages_product_id_idx on public.messages(product_id);

notify pgrst, 'reload schema';
commit;
