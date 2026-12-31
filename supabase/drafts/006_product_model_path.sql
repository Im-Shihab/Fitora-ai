-- Optional object path in the product-images bucket for a GLB asset.
alter table public.products add column if not exists model_path text;
