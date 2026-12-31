-- Keep public catalog SELECT policies separate from staff mutations so RLS
-- does not evaluate multiple permissive policies for the same read.
begin;

drop policy if exists categories_staff_write on public.categories;
create policy categories_staff_insert on public.categories for insert to authenticated
  with check ((select public.fitora_is_staff()));
create policy categories_staff_update on public.categories for update to authenticated
  using ((select public.fitora_is_staff())) with check ((select public.fitora_is_staff()));
create policy categories_staff_delete on public.categories for delete to authenticated
  using ((select public.fitora_is_staff()));

drop policy if exists products_staff_write on public.products;
create policy products_staff_insert on public.products for insert to authenticated
  with check ((select public.fitora_is_staff()));
create policy products_staff_update on public.products for update to authenticated
  using ((select public.fitora_is_staff())) with check ((select public.fitora_is_staff()));
create policy products_staff_delete on public.products for delete to authenticated
  using ((select public.fitora_is_staff()));

drop policy if exists images_staff_write on public.product_images;
create policy images_staff_insert on public.product_images for insert to authenticated
  with check ((select public.fitora_is_staff()));
create policy images_staff_update on public.product_images for update to authenticated
  using ((select public.fitora_is_staff())) with check ((select public.fitora_is_staff()));
create policy images_staff_delete on public.product_images for delete to authenticated
  using ((select public.fitora_is_staff()));

drop policy if exists variants_staff_write on public.product_variants;
create policy variants_staff_insert on public.product_variants for insert to authenticated
  with check ((select public.fitora_is_staff()));
create policy variants_staff_update on public.product_variants for update to authenticated
  using ((select public.fitora_is_staff())) with check ((select public.fitora_is_staff()));
create policy variants_staff_delete on public.product_variants for delete to authenticated
  using ((select public.fitora_is_staff()));

notify pgrst, 'reload schema';
commit;
