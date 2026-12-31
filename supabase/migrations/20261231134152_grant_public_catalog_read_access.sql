-- The storefront reads catalog rows with the anon key. RLS policies still
-- constrain visible rows; these grants make the tables available to PostgREST.
grant usage on schema public to anon, authenticated;
grant select on table
  public.categories,
  public.products,
  public.product_images,
  public.product_variants,
  public.product_reviews
to anon, authenticated;

notify pgrst, 'reload schema';
