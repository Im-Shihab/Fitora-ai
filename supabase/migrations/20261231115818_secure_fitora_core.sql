-- Fitora core schema. Firebase UID is mapped to profiles.firebase_uid.
begin;

create table public.profiles (
  id uuid primary key default gen_random_uuid(),
  firebase_uid text not null unique check (length(trim(firebase_uid)) between 1 and 128),
  full_name text,
  phone text,
  created_at timestamptz not null default now()
);

create table public.staff_roles (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  role text not null check (role in ('admin', 'staff')),
  created_at timestamptz not null default now()
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  created_at timestamptz not null default now()
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories(id) on delete restrict,
  sku text unique,
  brand text not null default 'Fitora',
  source_url text,
  attributes jsonb not null default '{}'::jsonb check (jsonb_typeof(attributes) = 'object'),
  specs_verified boolean not null default false,
  name text not null check (length(trim(name)) > 0),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description text not null default '',
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  storage_path text not null check (length(trim(storage_path)) > 0),
  alt_text text,
  sort_order integer not null default 0 check (sort_order >= 0),
  created_at timestamptz not null default now(),
  unique (product_id, sort_order)
);

create table public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  sku text not null unique check (length(trim(sku)) > 0),
  size text not null check (length(trim(size)) > 0),
  color text not null check (length(trim(color)) > 0),
  price_bdt numeric(12,2) not null check (price_bdt >= 0),
  stock integer not null default 0 check (stock >= 0),
  stock_confirmed boolean not null default true,
  created_at timestamptz not null default now(),
  unique (product_id, size, color)
);

create table public.addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  recipient_name text not null,
  phone text not null,
  address_line text not null,
  city text not null,
  district text,
  postal_code text,
  created_at timestamptz not null default now()
);

create table public.wishlist_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, product_id)
);

create table public.cart_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  variant_id uuid not null references public.product_variants(id) on delete cascade,
  quantity integer not null default 1 check (quantity > 0),
  created_at timestamptz not null default now(),
  unique (user_id, variant_id)
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete restrict,
  status text not null check (status in ('pending','confirmed','processing','shipped','delivered','cancelled')),
  shipping_address jsonb not null check (jsonb_typeof(shipping_address) = 'object'),
  subtotal_bdt numeric(12,2) not null check (subtotal_bdt >= 0),
  shipping_bdt numeric(12,2) not null default 0 check (shipping_bdt >= 0),
  total_bdt numeric(12,2) generated always as (subtotal_bdt + shipping_bdt) stored not null,
  created_at timestamptz not null default now()
);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  variant_id uuid references public.product_variants(id) on delete set null,
  product_name text not null,
  size text not null,
  color text not null,
  unit_price_bdt numeric(12,2) not null check (unit_price_bdt >= 0),
  quantity integer not null check (quantity > 0),
  line_total_bdt numeric(12,2) generated always as (unit_price_bdt * quantity) stored not null
);

create table public.product_reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  rating integer not null check (rating between 1 and 5),
  body text,
  created_at timestamptz not null default now(),
  unique (user_id, product_id)
);

create table public.product_views (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  viewed_at timestamptz not null default now()
);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  sender_id uuid references public.profiles(id) on delete set null,
  sender_kind text not null check (sender_kind in ('customer','staff')),
  body text not null check (length(trim(body)) > 0 and length(body) <= 5000),
  created_at timestamptz not null default now()
);

alter table public.categories add column is_active boolean not null default true;
alter table public.products add column model_path text;
alter table public.messages add column customer_read_at timestamptz;
alter table public.messages add column staff_read_at timestamptz;

create index products_category_id_idx on public.products (category_id);
create index addresses_user_id_idx on public.addresses (user_id);
create index wishlist_items_product_id_idx on public.wishlist_items (product_id);
create index cart_items_variant_id_idx on public.cart_items (variant_id);
create index orders_user_id_idx on public.orders (user_id, created_at desc);
create index orders_status_idx on public.orders (status, created_at desc);
create index order_items_order_id_idx on public.order_items (order_id);
create index order_items_variant_id_idx on public.order_items (variant_id);
create index product_reviews_product_id_idx on public.product_reviews (product_id);
create index product_views_user_id_idx on public.product_views (user_id, viewed_at desc);
create index product_views_product_id_idx on public.product_views (product_id, viewed_at desc);
create index messages_user_id_idx on public.messages (user_id, created_at);
create index messages_sender_id_idx on public.messages (sender_id);

commit;


-- Firebase-backed ownership, role checks, and server-calculated COD checkout.
create table public.delivery_zones (
  code text primary key check (code ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  label text not null check (length(trim(label)) > 0),
  fee_bdt numeric(12,2) not null check (fee_bdt >= 0)
);
alter table public.messages add column product_id uuid references public.products(id) on delete set null;
alter table public.messages add column order_id uuid references public.orders(id) on delete set null;
insert into public.delivery_zones(code,label,fee_bdt) values
  ('dhaka','Dhaka city',70), ('outside-dhaka','Outside Dhaka',130);
alter table public.orders add column payment_method text not null default 'cash_on_delivery'
  check (payment_method in ('cash_on_delivery','online'));
alter table public.orders add column payment_status text not null default 'pending'
  check (payment_status in ('pending','paid','failed'));

create or replace function public.fitora_is_staff() returns boolean
language sql stable set search_path = '' as $$
  select coalesce((auth.jwt()->>'staff')::boolean, false)
      or coalesce((auth.jwt()->>'admin')::boolean, false)
      or coalesce((auth.jwt()->>'superAdmin')::boolean, false)
$$;

create or replace function public.fitora_ensure_profile() returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_uid text := auth.jwt()->>'sub'; v_id uuid;
begin
  if auth.role() <> 'authenticated' or v_uid is null or length(v_uid) > 128 then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  insert into public.profiles(firebase_uid,full_name)
    values(v_uid, nullif(left(coalesce(auth.jwt()->>'name',''),100),''))
    on conflict(firebase_uid) do update set full_name = coalesce(public.profiles.full_name, excluded.full_name)
    returning id into v_id;
  return v_id;
end;
$$;
revoke all on function public.fitora_ensure_profile() from public, anon;
grant execute on function public.fitora_ensure_profile() to authenticated;

create or replace function public.fitora_create_cod_order(
  p_shipping_address jsonb, p_delivery_zone text, p_items jsonb
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_uid text := auth.jwt()->>'sub'; v_user_id uuid; v_order_id uuid;
  v_shipping numeric(12,2); v_subtotal numeric(12,2) := 0;
  v_stock integer; v_stock_confirmed boolean; v_price numeric(12,2); v_size text; v_color text; v_name text;
  v_lines jsonb := '[]'::jsonb; v_line record;
begin
  if auth.role() <> 'authenticated' or v_uid is null then raise exception 'Authentication required' using errcode='42501'; end if;
  select id into v_user_id from public.profiles where firebase_uid = v_uid;
  if not found then raise exception 'Customer profile is not ready'; end if;
  if p_shipping_address is null or jsonb_typeof(p_shipping_address) <> 'object'
     or coalesce(length(trim(p_shipping_address->>'recipient_name')),0) not between 2 and 100
     or coalesce((p_shipping_address->>'phone') !~ '^(\+8801|01)[3-9][0-9]{8}$',true)
     or coalesce(length(trim(p_shipping_address->>'address_line')),0) not between 5 and 250
     or coalesce(length(trim(p_shipping_address->>'city')),0) not between 2 and 100
     or coalesce(length(trim(p_shipping_address->>'district')),0)>100 then
    raise exception 'A valid shipping address is required';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 50 then
    raise exception 'Choose between 1 and 50 cart items';
  end if;
  if exists(select 1 from jsonb_to_recordset(p_items) as x(variant_id uuid,quantity integer)
    where x.variant_id is null or x.quantity is null or x.quantity not between 1 and 20) then
    raise exception 'Invalid item quantity or variant';
  end if;
  if exists(select 1 from jsonb_to_recordset(p_items) as x(variant_id uuid,quantity integer)
    group by x.variant_id having sum(x.quantity)>20) then
    raise exception 'Maximum quantity per variant is 20';
  end if;
  select fee_bdt into v_shipping from public.delivery_zones where code = p_delivery_zone;
  if not found then raise exception 'Unknown delivery zone'; end if;
  for v_line in select x.variant_id, sum(x.quantity)::integer quantity
    from jsonb_to_recordset(p_items) as x(variant_id uuid,quantity integer)
    group by x.variant_id order by x.variant_id
  loop
    select v.stock,v.stock_confirmed,v.price_bdt,v.size,v.color,p.name
      into v_stock,v_stock_confirmed,v_price,v_size,v_color,v_name
      from public.product_variants v join public.products p on p.id=v.product_id
      where v.id=v_line.variant_id and p.is_active for update of v;
    if not found or not v_stock_confirmed or v_stock < v_line.quantity then
      raise exception 'A selected item has unconfirmed or insufficient stock';
    end if;
    v_subtotal := v_subtotal + v_price * v_line.quantity;
    update public.product_variants set stock=stock-v_line.quantity where id=v_line.variant_id;
    v_lines := v_lines || jsonb_build_array(jsonb_build_object('variant_id',v_line.variant_id,
      'product_name',v_name,'size',v_size,'color',v_color,'unit_price_bdt',v_price,'quantity',v_line.quantity));
  end loop;
  insert into public.orders(user_id,status,shipping_address,subtotal_bdt,shipping_bdt,payment_method,payment_status)
    values(v_user_id,'pending',p_shipping_address||jsonb_build_object('delivery_zone',p_delivery_zone),
      v_subtotal,v_shipping,'cash_on_delivery','pending') returning id into v_order_id;
  insert into public.order_items(order_id,variant_id,product_name,size,color,unit_price_bdt,quantity)
    select v_order_id,x.variant_id,x.product_name,x.size,x.color,x.unit_price_bdt,x.quantity
    from jsonb_to_recordset(v_lines) as x(variant_id uuid,product_name text,size text,color text,unit_price_bdt numeric,quantity integer);
  return v_order_id;
end;
$$;
revoke all on function public.fitora_create_cod_order(jsonb,text,jsonb) from public, anon;
grant execute on function public.fitora_create_cod_order(jsonb,text,jsonb) to authenticated;

alter table public.profiles enable row level security;
alter table public.staff_roles enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_images enable row level security;
alter table public.product_variants enable row level security;
alter table public.addresses enable row level security;
alter table public.wishlist_items enable row level security;
alter table public.cart_items enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.product_reviews enable row level security;
alter table public.product_views enable row level security;
alter table public.messages enable row level security;
alter table public.delivery_zones enable row level security;

create policy profile_read_own on public.profiles for select to authenticated using(firebase_uid=auth.jwt()->>'sub' or public.fitora_is_staff());
create policy profile_insert_own on public.profiles for insert to authenticated with check(firebase_uid=auth.jwt()->>'sub');
create policy profile_update_own on public.profiles for update to authenticated using(firebase_uid=auth.jwt()->>'sub') with check(firebase_uid=auth.jwt()->>'sub');
create policy staff_roles_staff_read on public.staff_roles for select to authenticated using(public.fitora_is_staff());
create policy categories_public_read on public.categories for select to anon,authenticated using(is_active or public.fitora_is_staff());
create policy categories_staff_write on public.categories for all to authenticated using(public.fitora_is_staff()) with check(public.fitora_is_staff());
create policy products_public_read on public.products for select to anon,authenticated using(is_active or public.fitora_is_staff());
create policy products_staff_write on public.products for all to authenticated using(public.fitora_is_staff()) with check(public.fitora_is_staff());
create policy images_public_read on public.product_images for select to anon,authenticated using(exists(select 1 from public.products p where p.id=product_id and (p.is_active or public.fitora_is_staff())));
create policy images_staff_write on public.product_images for all to authenticated using(public.fitora_is_staff()) with check(public.fitora_is_staff());
create policy variants_public_read on public.product_variants for select to anon,authenticated using(exists(select 1 from public.products p where p.id=product_id and (p.is_active or public.fitora_is_staff())));
create policy variants_staff_write on public.product_variants for all to authenticated using(public.fitora_is_staff()) with check(public.fitora_is_staff());
create policy addresses_owner_all on public.addresses for all to authenticated using(user_id=(select id from public.profiles where firebase_uid=auth.jwt()->>'sub')) with check(user_id=(select id from public.profiles where firebase_uid=auth.jwt()->>'sub'));
create policy wishlist_owner_all on public.wishlist_items for all to authenticated using(user_id=(select id from public.profiles where firebase_uid=auth.jwt()->>'sub')) with check(user_id=(select id from public.profiles where firebase_uid=auth.jwt()->>'sub'));
create policy cart_owner_all on public.cart_items for all to authenticated using(user_id=(select id from public.profiles where firebase_uid=auth.jwt()->>'sub')) with check(user_id=(select id from public.profiles where firebase_uid=auth.jwt()->>'sub'));
create policy orders_owner_or_staff_read on public.orders for select to authenticated using(user_id=(select id from public.profiles where firebase_uid=auth.jwt()->>'sub') or public.fitora_is_staff());
create policy orders_staff_update on public.orders for update to authenticated using(public.fitora_is_staff()) with check(public.fitora_is_staff());
revoke insert, update, delete on public.orders from anon, authenticated;
grant update(status) on public.orders to authenticated;
create policy order_items_owner_or_staff_read on public.order_items for select to authenticated using(exists(select 1 from public.orders o where o.id=order_id and (o.user_id=(select id from public.profiles where firebase_uid=auth.jwt()->>'sub') or public.fitora_is_staff())));
create policy reviews_public_read on public.product_reviews for select to anon,authenticated using(true);
create policy reviews_owner_write on public.product_reviews for insert to authenticated with check(user_id=(select id from public.profiles where firebase_uid=auth.jwt()->>'sub'));
create policy reviews_owner_edit on public.product_reviews for update to authenticated using(user_id=(select id from public.profiles where firebase_uid=auth.jwt()->>'sub')) with check(user_id=(select id from public.profiles where firebase_uid=auth.jwt()->>'sub'));
create policy reviews_owner_delete on public.product_reviews for delete to authenticated using(user_id=(select id from public.profiles where firebase_uid=auth.jwt()->>'sub'));
create policy views_owner_all on public.product_views for all to authenticated using(user_id=(select id from public.profiles where firebase_uid=auth.jwt()->>'sub')) with check(user_id=(select id from public.profiles where firebase_uid=auth.jwt()->>'sub'));
create policy messages_customer_read on public.messages for select to authenticated using(user_id=(select id from public.profiles where firebase_uid=auth.jwt()->>'sub') or public.fitora_is_staff());
create policy messages_sender_insert on public.messages for insert to authenticated with check(
  (user_id=(select id from public.profiles where firebase_uid=auth.jwt()->>'sub') and sender_kind='customer'
   and (sender_id is null or sender_id=user_id)
   and (order_id is null or exists(select 1 from public.orders o where o.id=order_id and o.user_id=user_id)))
  or (public.fitora_is_staff() and sender_kind='staff'
   and (sender_id is null or sender_id=(select id from public.profiles where firebase_uid=auth.jwt()->>'sub'))));
create or replace function public.fitora_mark_messages_read(p_customer_id uuid) returns integer
language plpgsql security definer set search_path = '' as $$
declare v_uid text := auth.jwt()->>'sub'; v_reader uuid; v_count integer;
begin
  if auth.role() <> 'authenticated' or v_uid is null then raise exception 'Authentication required' using errcode='42501'; end if;
  select id into v_reader from public.profiles where firebase_uid=v_uid;
  if not found then return 0; end if;
  if public.fitora_is_staff() then
    update public.messages set staff_read_at=now() where user_id=p_customer_id and sender_kind='customer' and staff_read_at is null;
  else
    if p_customer_id <> v_reader then raise exception 'Not allowed' using errcode='42501'; end if;
    update public.messages set customer_read_at=now() where user_id=v_reader and sender_kind='staff' and customer_read_at is null;
  end if;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;
revoke all on function public.fitora_mark_messages_read(uuid) from public, anon;
grant execute on function public.fitora_mark_messages_read(uuid) to authenticated;
create policy zones_public_read on public.delivery_zones for select to anon,authenticated using(true);

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('product-images','product-images',true,5242880,array['image/jpeg','image/png','image/webp'])
on conflict(id) do update set public=true,file_size_limit=5242880,allowed_mime_types=array['image/jpeg','image/png','image/webp'];
create policy product_images_public_read on storage.objects for select to anon,authenticated using(bucket_id='product-images');
create policy product_images_staff_insert on storage.objects for insert to authenticated with check(bucket_id='product-images' and public.fitora_is_staff());
create policy product_images_staff_update on storage.objects for update to authenticated using(bucket_id='product-images' and public.fitora_is_staff()) with check(bucket_id='product-images' and public.fitora_is_staff());
create policy product_images_staff_delete on storage.objects for delete to authenticated using(bucket_id='product-images' and public.fitora_is_staff());

alter publication supabase_realtime add table public.messages;
