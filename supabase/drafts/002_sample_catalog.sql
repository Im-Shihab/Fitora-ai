-- DRAFT SAMPLE DATA. Use only with the finalized schema in a disposable development database.
-- Existing products are left unchanged. Variants are created for newly inserted products.
begin;

insert into public.categories (name, slug) values
  ('Tops', 'tops'),
  ('Bottoms', 'bottoms'),
  ('Outerwear', 'outerwear'),
  ('Dresses', 'dresses'),
  ('Accessories', 'accessories')
on conflict (slug) do nothing;

with sample_products (slug, name, category_slug, description, price_bdt, color, sizes) as (
  values
    ('relaxed-cotton-tee', 'Relaxed Cotton Tee', 'tops', 'A soft, boxy everyday cotton tee.', 690, 'Ivory', array['S','M','L','XL']),
    ('ribbed-knit-top', 'Ribbed Knit Top', 'tops', 'A fitted rib-knit top with a clean neckline.', 890, 'Plum', array['S','M','L']),
    ('linen-blend-shirt', 'Linen Blend Shirt', 'tops', 'An airy button-down for warm days.', 1490, 'Sand', array['S','M','L','XL']),
    ('oversized-graphic-tee', 'Oversized Graphic Tee', 'tops', 'A relaxed silhouette with a graphic print.', 990, 'Charcoal', array['M','L','XL']),
    ('straight-leg-denim', 'Straight Leg Denim', 'bottoms', 'Classic straight-leg jeans in a mid-blue wash.', 2190, 'Blue', array['28','30','32','34']),
    ('tailored-wide-leg', 'Tailored Wide Leg', 'bottoms', 'Flowing tailored trousers with a high waist.', 1890, 'Black', array['S','M','L']),
    ('utility-cargo-pants', 'Utility Cargo Pants', 'bottoms', 'Durable cargo pants with roomy pockets.', 2290, 'Olive', array['S','M','L','XL']),
    ('pleated-midi-skirt', 'Pleated Midi Skirt', 'bottoms', 'A lightweight midi skirt with soft pleats.', 1590, 'Mocha', array['S','M','L']),
    ('denim-trucker', 'Denim Trucker', 'outerwear', 'A structured denim jacket with classic seams.', 3290, 'Blue', array['S','M','L','XL']),
    ('lightweight-overshirt', 'Lightweight Overshirt', 'outerwear', 'A versatile layering shirt with patch pockets.', 2490, 'Stone', array['M','L','XL']),
    ('cropped-twill-jacket', 'Cropped Twill Jacket', 'outerwear', 'A cropped jacket in sturdy cotton twill.', 2890, 'Sand', array['S','M','L']),
    ('city-windbreaker', 'City Windbreaker', 'outerwear', 'A lightweight hooded layer for breezy days.', 2690, 'Black', array['M','L','XL']),
    ('wrap-midi-dress', 'Wrap Midi Dress', 'dresses', 'A fluid wrap dress with a tie waist.', 2490, 'Wine', array['S','M','L']),
    ('cotton-shirt-dress', 'Cotton Shirt Dress', 'dresses', 'A crisp button-front cotton dress.', 2190, 'Ivory', array['S','M','L','XL']),
    ('evening-slip-dress', 'Evening Slip Dress', 'dresses', 'A simple satin-finish slip dress.', 2790, 'Plum', array['S','M','L']),
    ('tiered-day-dress', 'Tiered Day Dress', 'dresses', 'A breezy tiered dress for daytime wear.', 2290, 'Terracotta', array['S','M','L']),
    ('studio-tote', 'Studio Tote', 'accessories', 'A roomy everyday tote with reinforced handles.', 1490, 'Plum', array['One size']),
    ('minimal-cap', 'Minimal Cap', 'accessories', 'A clean six-panel cap with an adjustable fit.', 590, 'Black', array['One size']),
    ('woven-scarf', 'Woven Scarf', 'accessories', 'A soft woven scarf with a fringed edge.', 790, 'Sand', array['One size']),
    ('crossbody-bag', 'Crossbody Bag', 'accessories', 'A compact crossbody bag for daily essentials.', 1790, 'Mocha', array['One size'])
),
inserted as (
  insert into public.products (slug, name, category_id, description)
  select s.slug, s.name, c.id, s.description
  from sample_products s
  join public.categories c on c.slug = s.category_slug
  on conflict (slug) do nothing
  returning id, slug
)
insert into public.product_variants (product_id, sku, size, color, price_bdt, stock)
select p.id, upper(p.slug || '-' || replace(sz.size, ' ', '-')), sz.size, s.color, s.price_bdt, 12
from inserted p
join sample_products s on s.slug = p.slug
cross join lateral unnest(s.sizes) as sz(size)
on conflict (product_id, size, color) do nothing;

commit;

