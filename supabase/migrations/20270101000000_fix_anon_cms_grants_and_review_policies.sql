-- Fix anon HTTP 401 on public CMS tables (homepage_sections, cms_pages,
-- navigation_items, store_settings, collections, collection_products) by
-- granting EXECUTE on read-safe helper predicates to anon. Both functions
-- immediately return false when unauthenticated via fitora_staff_role().
-- Also consolidate multiple permissive policies on product_reviews.
begin;

grant execute on function public.fitora_is_admin() to anon, authenticated;
grant execute on function public.fitora_can_manage_catalog() to anon, authenticated;

-- Consolidate product_reviews UPDATE policies into a single permissive policy
drop policy if exists reviews_owner_edit on public.product_reviews;
drop policy if exists reviews_staff_update on public.product_reviews;
drop policy if exists reviews_owner_or_staff_update on public.product_reviews;
create policy reviews_owner_or_staff_update on public.product_reviews
  for update to authenticated
  using (
    user_id = (select id from public.profiles where firebase_uid = (select public.fitora_current_firebase_uid()))
    or (select public.fitora_can_manage_messages())
  )
  with check (
    user_id = (select id from public.profiles where firebase_uid = (select public.fitora_current_firebase_uid()))
    or (select public.fitora_can_manage_messages())
  );

-- Consolidate product_reviews DELETE policies into a single permissive policy
drop policy if exists reviews_owner_delete on public.product_reviews;
drop policy if exists reviews_staff_delete on public.product_reviews;
drop policy if exists reviews_owner_or_staff_delete on public.product_reviews;
create policy reviews_owner_or_staff_delete on public.product_reviews
  for delete to authenticated
  using (
    user_id = (select id from public.profiles where firebase_uid = (select public.fitora_current_firebase_uid()))
    or (select public.fitora_can_manage_messages())
  );

notify pgrst, 'reload schema';
commit;
