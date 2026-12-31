-- Fitora Centralized E-Commerce CMS Schema Extension
-- Strictly additive migration. Apply AFTER 20261231170000_complete_grants_security_and_features.sql.
-- IMPORTANT: Do not apply to production without explicit review and approval.
begin;

-- ============================================================================
-- 1. SHARED HELPERS
-- ============================================================================
create or replace function public.fitora_is_admin() returns boolean
language sql stable set search_path = '' as $$
  select public.fitora_staff_role() in ('super_admin', 'admin');
$$;
revoke all on function public.fitora_is_admin() from public, anon;
grant execute on function public.fitora_is_admin() to authenticated;

create or replace function public.fitora_set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
revoke all on function public.fitora_set_updated_at() from public, anon, authenticated;

-- ============================================================================
-- 2. PRODUCT, CATEGORY & COLLECTION CMS EXTENSIONS
-- ============================================================================
alter table public.products
  add column if not exists status text not null default 'published'
    check (status in ('draft', 'published', 'archived')),
  add column if not exists is_featured boolean not null default false,
  add column if not exists compare_at_price_bdt numeric(12,2)
    check (compare_at_price_bdt is null or compare_at_price_bdt >= 0),
  add column if not exists seo_title text
    check (seo_title is null or length(seo_title) <= 160),
  add column if not exists seo_description text
    check (seo_description is null or length(seo_description) <= 320),
  add column if not exists updated_at timestamptz not null default now();

-- Backfill status to reflect current is_active flag
update public.products
  set status = case when is_active then 'published' else 'archived' end
  where status = 'published' and is_active = false;

drop trigger if exists fitora_products_updated_at on public.products;
create trigger fitora_products_updated_at
  before update on public.products
  for each row execute function public.fitora_set_updated_at();

create index if not exists products_status_featured_idx
  on public.products (status, is_featured, created_at desc);

alter table public.categories
  add column if not exists parent_id uuid references public.categories(id) on delete set null,
  add column if not exists description text not null default '',
  add column if not exists image_path text,
  add column if not exists sort_order integer not null default 0,
  add column if not exists seo_title text
    check (seo_title is null or length(seo_title) <= 160),
  add column if not exists seo_description text
    check (seo_description is null or length(seo_description) <= 320);

create index if not exists categories_parent_id_idx on public.categories (parent_id) where parent_id is not null;
create index if not exists categories_sort_order_idx on public.categories (sort_order, name);

create table if not exists public.collections (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description text not null default '',
  collection_type text not null default 'custom'
    check (collection_type in ('men', 'women', 'seasonal', 'featured', 'new_arrivals', 'best_sellers', 'custom')),
  image_path text,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  seo_title text check (seo_title is null or length(seo_title) <= 160),
  seo_description text check (seo_description is null or length(seo_description) <= 320),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.collection_products (
  collection_id uuid not null references public.collections(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  sort_order integer not null default 0,
  primary key (collection_id, product_id)
);

create index if not exists collection_products_product_id_idx
  on public.collection_products (product_id);

drop trigger if exists fitora_collections_updated_at on public.collections;
create trigger fitora_collections_updated_at
  before update on public.collections
  for each row execute function public.fitora_set_updated_at();

alter table public.collections enable row level security;
alter table public.collection_products enable row level security;
grant select on table public.collections, public.collection_products to anon, authenticated;
grant insert, update, delete on table public.collections, public.collection_products to authenticated;

drop policy if exists collections_public_read on public.collections;
create policy collections_public_read on public.collections for select to anon, authenticated
  using (is_active or (select public.fitora_can_manage_catalog()));
drop policy if exists collections_staff_insert on public.collections;
create policy collections_staff_insert on public.collections for insert to authenticated
  with check ((select public.fitora_can_manage_catalog()));
drop policy if exists collections_staff_update on public.collections;
create policy collections_staff_update on public.collections for update to authenticated
  using ((select public.fitora_can_manage_catalog()))
  with check ((select public.fitora_can_manage_catalog()));
drop policy if exists collections_staff_delete on public.collections;
create policy collections_staff_delete on public.collections for delete to authenticated
  using ((select public.fitora_can_manage_catalog()));

drop policy if exists collection_products_public_read on public.collection_products;
create policy collection_products_public_read on public.collection_products for select to anon, authenticated
  using (exists (
    select 1 from public.collections c
    where c.id = collection_id and (c.is_active or (select public.fitora_can_manage_catalog()))
  ));
drop policy if exists collection_products_staff_insert on public.collection_products;
create policy collection_products_staff_insert on public.collection_products for insert to authenticated
  with check ((select public.fitora_can_manage_catalog()));
drop policy if exists collection_products_staff_update on public.collection_products;
create policy collection_products_staff_update on public.collection_products for update to authenticated
  using ((select public.fitora_can_manage_catalog()))
  with check ((select public.fitora_can_manage_catalog()));
drop policy if exists collection_products_staff_delete on public.collection_products;
create policy collection_products_staff_delete on public.collection_products for delete to authenticated
  using ((select public.fitora_can_manage_catalog()));

-- ============================================================================
-- 3. CUSTOMER ACCOUNT STATUS & ORDER NOTES / HISTORY
-- ============================================================================
alter table public.profiles
  add column if not exists account_status text not null default 'active'
    check (account_status in ('active', 'suspended')),
  add column if not exists updated_at timestamptz not null default now();

drop trigger if exists fitora_profiles_updated_at on public.profiles;
create trigger fitora_profiles_updated_at
  before update on public.profiles
  for each row execute function public.fitora_set_updated_at();

alter table public.orders
  add column if not exists admin_notes text,
  add column if not exists coupon_code text,
  add column if not exists discount_bdt numeric(12,2) not null default 0 check (discount_bdt >= 0),
  add column if not exists final_total_bdt numeric(12,2) generated always as (greatest(0, subtotal_bdt - discount_bdt) + shipping_bdt) stored not null;

create table if not exists public.order_status_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  from_status text,
  to_status text not null,
  changed_by uuid references public.profiles(id) on delete set null,
  note text check (note is null or length(note) <= 500),
  created_at timestamptz not null default now()
);
create index if not exists order_status_history_order_id_idx
  on public.order_status_history (order_id, created_at desc);

alter table public.order_status_history enable row level security;
revoke insert, update, delete on table public.order_status_history from anon, authenticated;
grant select on table public.order_status_history to authenticated;

drop policy if exists order_status_history_read on public.order_status_history;
create policy order_status_history_read on public.order_status_history for select to authenticated
  using (exists (
    select 1 from public.orders o
    where o.id = order_id
      and (
        o.user_id = (select id from public.profiles where firebase_uid = (select public.fitora_current_firebase_uid()))
        or (select public.fitora_can_manage_orders())
      )
  ));

create or replace function public.fitora_log_order_status_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid;
begin
  if tg_op = 'UPDATE' and new.status is not distinct from old.status then
    return new;
  end if;
  select id into v_actor from public.profiles where firebase_uid = public.fitora_current_firebase_uid();
  insert into public.order_status_history (order_id, from_status, to_status, changed_by)
    values (new.id, case when tg_op = 'UPDATE' then old.status else null end, new.status, v_actor);
  return new;
end;
$$;
revoke all on function public.fitora_log_order_status_change() from public, anon, authenticated;

drop trigger if exists fitora_log_order_status_change on public.orders;
create trigger fitora_log_order_status_change
  after insert or update of status on public.orders
  for each row execute function public.fitora_log_order_status_change();

create or replace function public.fitora_update_order_notes(p_order_id uuid, p_notes text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.fitora_can_manage_orders() then
    raise exception 'Order manager access required' using errcode = '42501';
  end if;
  update public.orders
    set admin_notes = nullif(left(trim(coalesce(p_notes, '')), 2000), '')
    where id = p_order_id;
  if not found then
    raise exception 'Order not found' using errcode = 'P0002';
  end if;
end;
$$;
revoke all on function public.fitora_update_order_notes(uuid, text) from public, anon;
grant execute on function public.fitora_update_order_notes(uuid, text) to authenticated;

-- ============================================================================
-- 4. COUPONS & SERVER-SIDE DISCOUNT VALIDATION
-- ============================================================================
create table if not exists public.coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z0-9_-]{3,40}$'),
  description text not null default '',
  discount_type text not null check (discount_type in ('percent', 'fixed')),
  discount_value numeric(12,2) not null check (discount_value > 0),
  min_purchase_bdt numeric(12,2) not null default 0 check (min_purchase_bdt >= 0),
  max_discount_bdt numeric(12,2) check (max_discount_bdt is null or max_discount_bdt >= 0),
  starts_at timestamptz,
  expires_at timestamptz,
  usage_limit integer check (usage_limit is null or usage_limit > 0),
  per_customer_limit integer check (per_customer_limit is null or per_customer_limit > 0),
  usage_count integer not null default 0 check (usage_count >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.coupon_redemptions (
  id uuid primary key default gen_random_uuid(),
  coupon_id uuid not null references public.coupons(id) on delete cascade,
  order_id uuid not null unique references public.orders(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  discount_bdt numeric(12,2) not null check (discount_bdt >= 0),
  created_at timestamptz not null default now()
);

create index if not exists coupon_redemptions_coupon_user_idx
  on public.coupon_redemptions (coupon_id, user_id);

drop trigger if exists fitora_coupons_updated_at on public.coupons;
create trigger fitora_coupons_updated_at
  before update on public.coupons
  for each row execute function public.fitora_set_updated_at();

alter table public.coupons enable row level security;
alter table public.coupon_redemptions enable row level security;
revoke all on table public.coupons, public.coupon_redemptions from anon;
grant select, insert, update, delete on table public.coupons to authenticated;
grant select on table public.coupon_redemptions to authenticated;

drop policy if exists coupons_admin_read on public.coupons;
create policy coupons_admin_read on public.coupons for select to authenticated
  using ((select public.fitora_can_manage_orders()) or (select public.fitora_is_admin()));
drop policy if exists coupons_admin_write_ins on public.coupons;
create policy coupons_admin_write_ins on public.coupons for insert to authenticated
  with check ((select public.fitora_is_admin()));
drop policy if exists coupons_admin_write_upd on public.coupons;
create policy coupons_admin_write_upd on public.coupons for update to authenticated
  using ((select public.fitora_is_admin()))
  with check ((select public.fitora_is_admin()));
drop policy if exists coupons_admin_write_del on public.coupons;
create policy coupons_admin_write_del on public.coupons for delete to authenticated
  using ((select public.fitora_is_admin()));

drop policy if exists coupon_redemptions_read on public.coupon_redemptions;
create policy coupon_redemptions_read on public.coupon_redemptions for select to authenticated
  using (
    user_id = (select id from public.profiles where firebase_uid = (select public.fitora_current_firebase_uid()))
    or (select public.fitora_is_admin())
    or (select public.fitora_can_manage_orders())
  );

create or replace function public.fitora_validate_coupon(
  p_code text,
  p_subtotal_bdt numeric
) returns table(valid boolean, code text, discount_bdt numeric, message text)
language plpgsql security definer set search_path = '' as $$
declare
  v_code text := upper(trim(coalesce(p_code, '')));
  v_coupon public.coupons%rowtype;
  v_user_id uuid;
  v_user_uses integer := 0;
  v_discount numeric(12,2) := 0;
begin
  if not public.fitora_is_verified_user() then
    return query select false, v_code, 0::numeric, 'Sign in with a verified account to apply a coupon.';
    return;
  end if;
  if v_code = '' or p_subtotal_bdt is null or p_subtotal_bdt <= 0 then
    return query select false, v_code, 0::numeric, 'Enter a valid coupon code.';
    return;
  end if;
  select * into v_coupon from public.coupons where public.coupons.code = v_code and is_active = true;
  if not found then
    return query select false, v_code, 0::numeric, 'This coupon code is not active.';
    return;
  end if;
  if v_coupon.starts_at is not null and now() < v_coupon.starts_at then
    return query select false, v_code, 0::numeric, 'This coupon is not active yet.';
    return;
  end if;
  if v_coupon.expires_at is not null and now() > v_coupon.expires_at then
    return query select false, v_code, 0::numeric, 'This coupon has expired.';
    return;
  end if;
  if p_subtotal_bdt < v_coupon.min_purchase_bdt then
    return query select false, v_code, 0::numeric, format('Minimum order of ৳ %s required.', v_coupon.min_purchase_bdt);
    return;
  end if;
  if v_coupon.usage_limit is not null and v_coupon.usage_count >= v_coupon.usage_limit then
    return query select false, v_code, 0::numeric, 'This coupon has reached its usage limit.';
    return;
  end if;
  select id into v_user_id from public.profiles where firebase_uid = public.fitora_current_firebase_uid();
  if v_user_id is not null and v_coupon.per_customer_limit is not null then
    select count(*) into v_user_uses from public.coupon_redemptions
      where coupon_id = v_coupon.id and user_id = v_user_id;
    if v_user_uses >= v_coupon.per_customer_limit then
      return query select false, v_code, 0::numeric, 'You have already used this coupon the maximum number of times.';
      return;
    end if;
  end if;
  if v_coupon.discount_type = 'percent' then
    v_discount := round((p_subtotal_bdt * v_coupon.discount_value) / 100.0, 2);
    if v_coupon.max_discount_bdt is not null then
      v_discount := least(v_discount, v_coupon.max_discount_bdt);
    end if;
  else
    v_discount := v_coupon.discount_value;
  end if;
  v_discount := least(v_discount, p_subtotal_bdt);
  return query select true, v_coupon.code, v_discount, format('Coupon applied: -৳ %s', v_discount);
end;
$$;
revoke all on function public.fitora_validate_coupon(text, numeric) from public, anon;
grant execute on function public.fitora_validate_coupon(text, numeric) to authenticated;

-- Atomic COD checkout with optional server-validated coupon
create or replace function public.fitora_create_cod_order_with_coupon(
  p_request_id uuid,
  p_shipping_address jsonb,
  p_delivery_zone text,
  p_items jsonb,
  p_coupon_code text default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_order_id uuid;
  v_user_id uuid;
  v_subtotal numeric(12,2);
  v_code text := upper(trim(coalesce(p_coupon_code, '')));
  v_coupon public.coupons%rowtype;
  v_discount numeric(12,2) := 0;
  v_user_uses integer := 0;
  v_existing_coupon text;
begin
  v_order_id := public.fitora_create_cod_order_once(p_request_id, p_shipping_address, p_delivery_zone, p_items);
  select user_id, subtotal_bdt, coupon_code into v_user_id, v_subtotal, v_existing_coupon
    from public.orders where id = v_order_id for update;
  -- If retrying an already-created order or no coupon supplied, return immediately.
  if v_code = '' or v_existing_coupon is not null then
    return v_order_id;
  end if;
  -- Lock coupon row to enforce usage limits safely under concurrency.
  select * into v_coupon from public.coupons where code = v_code and is_active = true for update;
  if not found then
    raise exception 'Coupon code is not valid or active';
  end if;
  if v_coupon.starts_at is not null and now() < v_coupon.starts_at then
    raise exception 'Coupon is not active yet';
  end if;
  if v_coupon.expires_at is not null and now() > v_coupon.expires_at then
    raise exception 'Coupon has expired';
  end if;
  if v_subtotal < v_coupon.min_purchase_bdt then
    raise exception 'Order subtotal does not meet the coupon minimum';
  end if;
  if v_coupon.usage_limit is not null and v_coupon.usage_count >= v_coupon.usage_limit then
    raise exception 'Coupon usage limit reached';
  end if;
  if v_coupon.per_customer_limit is not null then
    select count(*) into v_user_uses from public.coupon_redemptions
      where coupon_id = v_coupon.id and user_id = v_user_id;
    if v_user_uses >= v_coupon.per_customer_limit then
      raise exception 'Per-customer coupon limit reached';
    end if;
  end if;
  if v_coupon.discount_type = 'percent' then
    v_discount := round((v_subtotal * v_coupon.discount_value) / 100.0, 2);
    if v_coupon.max_discount_bdt is not null then
      v_discount := least(v_discount, v_coupon.max_discount_bdt);
    end if;
  else
    v_discount := v_coupon.discount_value;
  end if;
  v_discount := least(v_discount, v_subtotal);
  update public.orders set coupon_code = v_coupon.code, discount_bdt = v_discount where id = v_order_id;
  insert into public.coupon_redemptions (coupon_id, order_id, user_id, discount_bdt)
    values (v_coupon.id, v_order_id, v_user_id, v_discount);
  update public.coupons set usage_count = usage_count + 1 where id = v_coupon.id;
  return v_order_id;
end;
$$;
revoke all on function public.fitora_create_cod_order_with_coupon(uuid, jsonb, text, jsonb, text) from public, anon;
grant execute on function public.fitora_create_cod_order_with_coupon(uuid, jsonb, text, jsonb, text) to authenticated;

-- ============================================================================
-- 5. HOMEPAGE, CONTENT PAGES, NAVIGATION, MEDIA & STORE SETTINGS CMS
-- ============================================================================
create table if not exists public.homepage_sections (
  id uuid primary key default gen_random_uuid(),
  section_key text not null unique check (section_key ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  section_type text not null
    check (section_type in ('hero', 'categories', 'new_arrivals', 'men_edit', 'featured_products', 'collection', 'promo', 'editorial')),
  title text not null default '',
  subtitle text not null default '',
  body text not null default '',
  image_path text,
  cta_label text,
  cta_url text,
  config jsonb not null default '{}'::jsonb check (jsonb_typeof(config) = 'object'),
  sort_order integer not null default 0,
  is_visible boolean not null default true,
  updated_at timestamptz not null default now()
);

create table if not exists public.cms_pages (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null check (length(trim(title)) > 0),
  content text not null default '',
  page_type text not null default 'custom'
    check (page_type in ('about', 'contact', 'shipping', 'returns', 'privacy', 'terms', 'custom')),
  is_published boolean not null default false,
  seo_title text check (seo_title is null or length(seo_title) <= 160),
  seo_description text check (seo_description is null or length(seo_description) <= 320),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.navigation_items (
  id uuid primary key default gen_random_uuid(),
  location text not null check (location in ('header', 'footer_shop', 'footer_care', 'footer_policies')),
  label text not null check (length(trim(label)) > 0),
  href text not null check (length(trim(href)) > 0),
  sort_order integer not null default 0,
  is_visible boolean not null default true,
  open_in_new_tab boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists public.store_settings (
  key text primary key check (key ~ '^[a-z0-9_]+$'),
  value jsonb not null default '{}'::jsonb check (jsonb_typeof(value) = 'object'),
  is_public boolean not null default true,
  updated_at timestamptz not null default now()
);

create table if not exists public.media_assets (
  id uuid primary key default gen_random_uuid(),
  bucket text not null default 'product-images',
  storage_path text not null unique,
  file_name text not null,
  mime_type text not null,
  size_bytes integer not null check (size_bytes >= 0),
  alt_text text not null default '',
  uploaded_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.staff_activity_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  actor_role text,
  action text not null check (length(trim(action)) between 1 and 120),
  entity_type text not null check (length(trim(entity_type)) between 1 and 80),
  entity_id text,
  details jsonb not null default '{}'::jsonb check (jsonb_typeof(details) = 'object'),
  created_at timestamptz not null default now()
);

create index if not exists staff_activity_logs_created_idx on public.staff_activity_logs (created_at desc);
create index if not exists media_assets_created_idx on public.media_assets (created_at desc);
create index if not exists navigation_items_location_sort_idx on public.navigation_items (location, sort_order);

drop trigger if exists fitora_homepage_sections_updated_at on public.homepage_sections;
create trigger fitora_homepage_sections_updated_at before update on public.homepage_sections
  for each row execute function public.fitora_set_updated_at();
drop trigger if exists fitora_cms_pages_updated_at on public.cms_pages;
create trigger fitora_cms_pages_updated_at before update on public.cms_pages
  for each row execute function public.fitora_set_updated_at();
drop trigger if exists fitora_navigation_items_updated_at on public.navigation_items;
create trigger fitora_navigation_items_updated_at before update on public.navigation_items
  for each row execute function public.fitora_set_updated_at();
drop trigger if exists fitora_store_settings_updated_at on public.store_settings;
create trigger fitora_store_settings_updated_at before update on public.store_settings
  for each row execute function public.fitora_set_updated_at();

-- Enable RLS and explicit grants
alter table public.homepage_sections enable row level security;
alter table public.cms_pages enable row level security;
alter table public.navigation_items enable row level security;
alter table public.store_settings enable row level security;
alter table public.media_assets enable row level security;
alter table public.staff_activity_logs enable row level security;

grant select on table public.homepage_sections, public.cms_pages, public.navigation_items, public.store_settings to anon, authenticated;
grant insert, update, delete on table public.homepage_sections, public.cms_pages, public.navigation_items, public.store_settings, public.media_assets to authenticated;
grant select on table public.media_assets, public.staff_activity_logs to authenticated;
revoke insert, update, delete on table public.staff_activity_logs from anon, authenticated;

-- RLS policies: public read only for published/visible/public rows; admin write
drop policy if exists homepage_sections_read on public.homepage_sections;
create policy homepage_sections_read on public.homepage_sections for select to anon, authenticated
  using (is_visible or (select public.fitora_is_admin()) or (select public.fitora_can_manage_catalog()));
drop policy if exists homepage_sections_ins on public.homepage_sections;
create policy homepage_sections_ins on public.homepage_sections for insert to authenticated
  with check ((select public.fitora_is_admin()));
drop policy if exists homepage_sections_upd on public.homepage_sections;
create policy homepage_sections_upd on public.homepage_sections for update to authenticated
  using ((select public.fitora_is_admin())) with check ((select public.fitora_is_admin()));
drop policy if exists homepage_sections_del on public.homepage_sections;
create policy homepage_sections_del on public.homepage_sections for delete to authenticated
  using ((select public.fitora_is_admin()));

drop policy if exists cms_pages_read on public.cms_pages;
create policy cms_pages_read on public.cms_pages for select to anon, authenticated
  using (is_published or (select public.fitora_is_admin()));
drop policy if exists cms_pages_ins on public.cms_pages;
create policy cms_pages_ins on public.cms_pages for insert to authenticated
  with check ((select public.fitora_is_admin()));
drop policy if exists cms_pages_upd on public.cms_pages;
create policy cms_pages_upd on public.cms_pages for update to authenticated
  using ((select public.fitora_is_admin())) with check ((select public.fitora_is_admin()));
drop policy if exists cms_pages_del on public.cms_pages;
create policy cms_pages_del on public.cms_pages for delete to authenticated
  using ((select public.fitora_is_admin()));

drop policy if exists navigation_items_read on public.navigation_items;
create policy navigation_items_read on public.navigation_items for select to anon, authenticated
  using (is_visible or (select public.fitora_is_admin()));
drop policy if exists navigation_items_ins on public.navigation_items;
create policy navigation_items_ins on public.navigation_items for insert to authenticated
  with check ((select public.fitora_is_admin()));
drop policy if exists navigation_items_upd on public.navigation_items;
create policy navigation_items_upd on public.navigation_items for update to authenticated
  using ((select public.fitora_is_admin())) with check ((select public.fitora_is_admin()));
drop policy if exists navigation_items_del on public.navigation_items;
create policy navigation_items_del on public.navigation_items for delete to authenticated
  using ((select public.fitora_is_admin()));

drop policy if exists store_settings_read on public.store_settings;
create policy store_settings_read on public.store_settings for select to anon, authenticated
  using (is_public or (select public.fitora_is_admin()));
drop policy if exists store_settings_ins on public.store_settings;
create policy store_settings_ins on public.store_settings for insert to authenticated
  with check ((select public.fitora_is_admin()));
drop policy if exists store_settings_upd on public.store_settings;
create policy store_settings_upd on public.store_settings for update to authenticated
  using ((select public.fitora_is_admin())) with check ((select public.fitora_is_admin()));
drop policy if exists store_settings_del on public.store_settings;
create policy store_settings_del on public.store_settings for delete to authenticated
  using ((select public.fitora_is_admin()));

drop policy if exists media_assets_read on public.media_assets;
create policy media_assets_read on public.media_assets for select to authenticated
  using ((select public.fitora_can_manage_catalog()) or (select public.fitora_is_admin()));
drop policy if exists media_assets_ins on public.media_assets;
create policy media_assets_ins on public.media_assets for insert to authenticated
  with check ((select public.fitora_can_manage_catalog()) or (select public.fitora_is_admin()));
drop policy if exists media_assets_upd on public.media_assets;
create policy media_assets_upd on public.media_assets for update to authenticated
  using ((select public.fitora_can_manage_catalog()) or (select public.fitora_is_admin()))
  with check ((select public.fitora_can_manage_catalog()) or (select public.fitora_is_admin()));
drop policy if exists media_assets_del on public.media_assets;
create policy media_assets_del on public.media_assets for delete to authenticated
  using ((select public.fitora_can_manage_catalog()) or (select public.fitora_is_admin()));

drop policy if exists staff_activity_logs_read on public.staff_activity_logs;
create policy staff_activity_logs_read on public.staff_activity_logs for select to authenticated
  using ((select public.fitora_is_admin()));

-- Review moderation update policy (staff can approve/hide reviews)
drop policy if exists reviews_staff_update on public.product_reviews;
create policy reviews_staff_update on public.product_reviews for update to authenticated
  using ((select public.fitora_can_manage_messages()))
  with check ((select public.fitora_can_manage_messages()));

-- ============================================================================
-- 6. ADMIN RPCS: CUSTOMERS CRM, ACTIVITY LOGGING, ACCOUNT STATUS
-- ============================================================================
create or replace function public.fitora_log_staff_action(
  p_action text,
  p_entity_type text,
  p_entity_id text default null,
  p_details jsonb default '{}'::jsonb
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_role text := public.fitora_staff_role();
  v_actor uuid;
begin
  if v_role is null then
    raise exception 'Staff access required' using errcode = '42501';
  end if;
  select id into v_actor from public.profiles where firebase_uid = public.fitora_current_firebase_uid();
  insert into public.staff_activity_logs (actor_id, actor_role, action, entity_type, entity_id, details)
    values (
      v_actor,
      v_role,
      left(trim(p_action), 120),
      left(trim(p_entity_type), 80),
      p_entity_id,
      case when jsonb_typeof(coalesce(p_details, '{}'::jsonb)) = 'object' then coalesce(p_details, '{}'::jsonb) else '{}'::jsonb end
    );
end;
$$;
revoke all on function public.fitora_log_staff_action(text, text, text, jsonb) from public, anon;
grant execute on function public.fitora_log_staff_action(text, text, text, jsonb) to authenticated;

create or replace function public.fitora_list_customers()
returns table(
  id uuid,
  firebase_uid text,
  full_name text,
  phone text,
  account_status text,
  staff_role text,
  order_count bigint,
  total_spent_bdt numeric,
  last_order_at timestamptz,
  created_at timestamptz
)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not (public.fitora_is_admin() or public.fitora_can_manage_orders()) then
    raise exception 'Admin or order manager access required' using errcode = '42501';
  end if;
  return query
    select
      p.id,
      p.firebase_uid,
      p.full_name,
      p.phone,
      p.account_status,
      sr.role as staff_role,
      count(o.id) filter (where o.status <> 'cancelled') as order_count,
      coalesce(sum(o.final_total_bdt) filter (where o.status <> 'cancelled'), 0)::numeric as total_spent_bdt,
      max(o.created_at) as last_order_at,
      p.created_at
    from public.profiles p
    left join public.staff_roles sr on sr.user_id = p.id
    left join public.orders o on o.user_id = p.id
    group by p.id, sr.role
    order by p.created_at desc
    limit 500;
end;
$$;
revoke all on function public.fitora_list_customers() from public, anon;
grant execute on function public.fitora_list_customers() to authenticated;

create or replace function public.fitora_set_customer_status(p_profile_id uuid, p_status text)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.fitora_is_admin() then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  if p_status not in ('active', 'suspended') then
    raise exception 'Invalid account status' using errcode = '22023';
  end if;
  update public.profiles set account_status = p_status where id = p_profile_id;
  if not found then
    raise exception 'Customer profile not found' using errcode = 'P0002';
  end if;
  perform public.fitora_log_staff_action('customer_status_updated', 'profile', p_profile_id::text, jsonb_build_object('status', p_status));
end;
$$;
revoke all on function public.fitora_set_customer_status(uuid, text) from public, anon;
grant execute on function public.fitora_set_customer_status(uuid, text) to authenticated;

-- ============================================================================
-- 7. IDEMPOTENT DEFAULT CMS SEED DATA (matches current live storefront)
-- ============================================================================
insert into public.homepage_sections (section_key, section_type, title, subtitle, body, image_path, cta_label, cta_url, sort_order, is_visible)
values
  ('hero', 'hero', 'Made for your moments.', 'A NEW SEASON, YOUR WAY', 'Thoughtful pieces, effortless style. Find the looks that feel like you.', '/fitora-virtual-fitting-studio.png', 'Shop the collection', '/fitora/shop', 10, true),
  ('categories', 'categories', 'Explore the collection', 'Find your feeling', '', null, 'View shop', '/fitora/shop', 20, true),
  ('new-arrivals', 'new_arrivals', 'New arrivals', 'Just in', '', null, 'View all', '/fitora/shop', 30, true),
  ('men-edit', 'men_edit', 'For him, too.', 'A considered edit', 'Modern Taaga Man essentials, chosen for everyday wear and the moments that matter.', null, 'Explore men', '/fitora/men', 40, true)
on conflict (section_key) do nothing;

insert into public.cms_pages (slug, title, content, page_type, is_published, seo_title, seo_description)
values
  ('about-us', 'About Fitora', 'Fitora brings considered contemporary fashion to shoppers across Bangladesh, with pricing in BDT and mobile-first browsing.', 'about', true, 'About Fitora', 'Learn about Fitora fashion.'),
  ('contact-us', 'Contact Us', 'Reach Fitora customer care through Messages in your account or email fitora.ai@proton.me.', 'contact', true, 'Contact Fitora', 'How to reach Fitora support.'),
  ('shipping-policy', 'Shipping Policy', 'We deliver inside Dhaka city and across Bangladesh. Delivery rates are shown clearly at checkout before order confirmation.', 'shipping', true, 'Shipping Policy — Fitora', 'Delivery zones and shipping fees.'),
  ('return-refund-policy', 'Return & Refund Policy', 'Pending unpaid orders can be cancelled directly from Order History. For delivered items, contact support via Messages with your order reference.', 'returns', true, 'Return & Refund Policy — Fitora', 'Returns, cancellations, and refunds.'),
  ('privacy-policy', 'Privacy Policy', 'Fitora stores only the account, bag, wishlist, order, and messaging data needed to fulfill your shopping experience.', 'privacy', true, 'Privacy Policy — Fitora', 'How Fitora protects your data.'),
  ('terms-and-conditions', 'Terms & Conditions', 'Orders are confirmed against live server-side prices and verified inventory. Unconfirmed stock cannot be purchased.', 'terms', true, 'Terms & Conditions — Fitora', 'Store terms and conditions.')
on conflict (slug) do nothing;

insert into public.navigation_items (location, label, href, sort_order, is_visible)
select v.location, v.label, v.href, v.sort_order, true
from (values
  ('header', 'Women', '/fitora', 10),
  ('header', 'Men', '/fitora/men', 20),
  ('header', 'Shop', '/fitora/shop', 30),
  ('header', 'Categories', '/fitora/categories', 40),
  ('header', 'For you', '/fitora/for-you', 50),
  ('footer_policies', 'About Us', '/fitora/pages/about-us', 10),
  ('footer_policies', 'Shipping Policy', '/fitora/pages/shipping-policy', 20),
  ('footer_policies', 'Return & Refund Policy', '/fitora/pages/return-refund-policy', 30),
  ('footer_policies', 'Privacy Policy', '/fitora/pages/privacy-policy', 40),
  ('footer_policies', 'Terms & Conditions', '/fitora/pages/terms-and-conditions', 50)
) as v(location, label, href, sort_order)
where not exists (
  select 1 from public.navigation_items n where n.location = v.location and n.href = v.href
);

insert into public.store_settings (key, value, is_public)
values
  ('store_info', jsonb_build_object(
    'name', 'Fitora',
    'tagline', 'Style for all the moments that make a day yours.',
    'contactEmail', 'fitora.ai@proton.me',
    'contactPhone', '',
    'address', 'Bangladesh',
    'currency', 'BDT',
    'storeAvailable', true
  ), true),
  ('announcement_bar', jsonb_build_object(
    'enabled', true,
    'text', 'A little more you, in every look',
    'secondaryText', 'Discover the new collection'
  ), true),
  ('social_links', jsonb_build_object(
    'instagram', '',
    'facebook', '',
    'tiktok', '',
    'youtube', ''
  ), true),
  ('checkout_config', jsonb_build_object(
    'codEnabled', true,
    'onlinePaymentEnabled', true,
    'taxRatePercent', 0,
    'checkoutNotice', 'Prices and stock are rechecked securely when you place your order.'
  ), true),
  ('seo_defaults', jsonb_build_object(
    'titleTemplate', '%s — Fitora',
    'defaultDescription', 'Thoughtful contemporary fashion in Bangladesh. Prices in BDT.'
  ), true),
  ('try_on_config', jsonb_build_object(
    'status', 'coming_soon',
    'headline', 'Virtual Try-On',
    'announcement', 'Our 3D fitting experience is in development and not active yet.',
    'instructions', 'When available, you will enter your height, weight, and skin tone on a product page to preview fit.',
    'visible', true
  ), true)
on conflict (key) do nothing;

notify pgrst, 'reload schema';
commit;
