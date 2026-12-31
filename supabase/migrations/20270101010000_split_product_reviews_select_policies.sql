-- Split product_reviews SELECT visibility by role so anonymous storefront reads
-- only evaluate `is_approved = true` without referencing public.profiles or
-- public.fitora_can_manage_messages() (neither is accessible to anon).
-- Authenticated users retain exact existing visibility: approved reviews,
-- their own reviews (including unapproved), or all reviews for authorized staff.
-- No new SECURITY DEFINER function and no anon grant on public.profiles needed.
begin;

drop policy if exists reviews_public_read on public.product_reviews;
drop policy if exists reviews_anon_read on public.product_reviews;
drop policy if exists reviews_authenticated_read on public.product_reviews;

create policy reviews_anon_read on public.product_reviews
  for select to anon
  using (is_approved = true);

create policy reviews_authenticated_read on public.product_reviews
  for select to authenticated
  using (
    is_approved = true
    or user_id = (
      select id from public.profiles
      where firebase_uid = (select public.fitora_current_firebase_uid())
    )
    or (select public.fitora_can_manage_messages())
  );

notify pgrst, 'reload schema';
commit;
