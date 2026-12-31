-- Harden customer message order references and cache JWT expressions once per
-- statement in ownership policies. Apply through a reviewed migration only.
begin;

drop policy if exists addresses_owner_all on public.addresses;
create policy addresses_owner_all on public.addresses for all to authenticated
  using (user_id = (select id from public.profiles where firebase_uid = (select auth.jwt()->>'sub')))
  with check (user_id = (select id from public.profiles where firebase_uid = (select auth.jwt()->>'sub')));

drop policy if exists cart_owner_all on public.cart_items;
create policy cart_owner_all on public.cart_items for all to authenticated
  using (user_id = (select id from public.profiles where firebase_uid = (select auth.jwt()->>'sub')))
  with check (user_id = (select id from public.profiles where firebase_uid = (select auth.jwt()->>'sub')));

drop policy if exists profile_insert_own on public.profiles;
create policy profile_insert_own on public.profiles for insert to authenticated
  with check (firebase_uid = (select auth.jwt()->>'sub'));
drop policy if exists profile_read_own on public.profiles;
create policy profile_read_own on public.profiles for select to authenticated
  using (firebase_uid = (select auth.jwt()->>'sub') or (select public.fitora_is_staff()));
drop policy if exists profile_update_own on public.profiles;
create policy profile_update_own on public.profiles for update to authenticated
  using (firebase_uid = (select auth.jwt()->>'sub'))
  with check (firebase_uid = (select auth.jwt()->>'sub'));

drop policy if exists wishlist_owner_all on public.wishlist_items;
create policy wishlist_owner_all on public.wishlist_items for all to authenticated
  using (user_id = (select id from public.profiles where firebase_uid = (select auth.jwt()->>'sub')))
  with check (user_id = (select id from public.profiles where firebase_uid = (select auth.jwt()->>'sub')));

drop policy if exists orders_owner_or_staff_read on public.orders;
create policy orders_owner_or_staff_read on public.orders for select to authenticated
  using (user_id = (select id from public.profiles where firebase_uid = (select auth.jwt()->>'sub'))
    or (select public.fitora_is_staff()));

drop policy if exists order_items_owner_or_staff_read on public.order_items;
create policy order_items_owner_or_staff_read on public.order_items for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_id
    and (o.user_id = (select id from public.profiles where firebase_uid = (select auth.jwt()->>'sub'))
      or (select public.fitora_is_staff()))));

drop policy if exists reviews_owner_write on public.product_reviews;
create policy reviews_owner_write on public.product_reviews for insert to authenticated
  with check (user_id = (select id from public.profiles where firebase_uid = (select auth.jwt()->>'sub')));
drop policy if exists reviews_owner_edit on public.product_reviews;
create policy reviews_owner_edit on public.product_reviews for update to authenticated
  using (user_id = (select id from public.profiles where firebase_uid = (select auth.jwt()->>'sub')))
  with check (user_id = (select id from public.profiles where firebase_uid = (select auth.jwt()->>'sub')));
drop policy if exists reviews_owner_delete on public.product_reviews;
create policy reviews_owner_delete on public.product_reviews for delete to authenticated
  using (user_id = (select id from public.profiles where firebase_uid = (select auth.jwt()->>'sub')));

drop policy if exists views_owner_all on public.product_views;
create policy views_owner_all on public.product_views for all to authenticated
  using (user_id = (select id from public.profiles where firebase_uid = (select auth.jwt()->>'sub')))
  with check (user_id = (select id from public.profiles where firebase_uid = (select auth.jwt()->>'sub')));

drop policy if exists messages_customer_read on public.messages;
create policy messages_customer_read on public.messages for select to authenticated
  using (user_id = (select id from public.profiles where firebase_uid = (select auth.jwt()->>'sub'))
    or (select public.fitora_is_staff()));

drop policy if exists messages_sender_insert on public.messages;
create policy messages_sender_insert on public.messages for insert to authenticated
  with check (
    (user_id = (select id from public.profiles where firebase_uid = (select auth.jwt()->>'sub'))
      and sender_kind = 'customer'
      and (sender_id is null or sender_id = user_id)
      and (order_id is null or exists (select 1 from public.orders o
        where o.id = messages.order_id and o.user_id = messages.user_id)))
    or ((select public.fitora_is_staff()) and sender_kind = 'staff'
      and (sender_id is null or sender_id = (select id from public.profiles where firebase_uid = (select auth.jwt()->>'sub')))
      and (order_id is null or exists (select 1 from public.orders o
        where o.id = messages.order_id and o.user_id = messages.user_id)))
  );

commit;
