begin;

alter table public.staff_roles drop constraint if exists staff_roles_role_check;
alter table public.staff_roles add constraint staff_roles_role_check
  check (role in ('admin','product_manager','inventory_manager','order_manager','customer_support'));

alter table public.orders add column if not exists tracking_carrier text
  check (tracking_carrier is null or length(trim(tracking_carrier)) between 2 and 80);
alter table public.orders add column if not exists tracking_number text
  check (tracking_number is null or length(trim(tracking_number)) between 2 and 120);
alter table public.orders add column if not exists tracking_url text
  check (tracking_url is null or (length(tracking_url) <= 2048 and tracking_url ~ '^https://'));
alter table public.orders add column if not exists payment_transaction_id text;
alter table public.orders add column if not exists paid_at timestamptz;
create unique index if not exists orders_payment_transaction_id_uidx
  on public.orders(payment_transaction_id) where payment_transaction_id is not null;

create or replace function public.fitora_create_online_order_once(
  p_request_id uuid,p_shipping_address jsonb,p_delivery_zone text,p_items jsonb
) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_uid text:=auth.jwt()->>'sub'; v_user_id uuid; v_order_id uuid; v_method text;
begin
  if auth.role()<>'authenticated' or v_uid is null or p_request_id is null then
    raise exception 'Authentication and an order request ID are required' using errcode='42501';
  end if;
  select id into v_user_id from public.profiles where firebase_uid=v_uid;
  if not found then raise exception 'Customer profile is not ready'; end if;
  select id,payment_method into v_order_id,v_method from public.orders
    where user_id=v_user_id and client_request_id=p_request_id for update;
  if found then
    if v_method<>'online' then raise exception 'This request ID already belongs to another payment method' using errcode='22023'; end if;
    return v_order_id;
  end if;
  v_order_id:=public.fitora_create_cod_order_once(p_request_id,p_shipping_address,p_delivery_zone,p_items);
  update public.orders set payment_method='online',payment_status='pending'
    where id=v_order_id and user_id=v_user_id and status='pending';
  if not found then raise exception 'Could not prepare the online order' using errcode='40001'; end if;
  return v_order_id;
end;
$$;
revoke all on function public.fitora_create_online_order_once(uuid,jsonb,text,jsonb) from public,anon;
grant execute on function public.fitora_create_online_order_once(uuid,jsonb,text,jsonb) to authenticated;

create or replace function public.fitora_staff_role() returns text
language plpgsql stable security definer set search_path = '' as $$
declare v_uid text := auth.jwt()->>'sub'; v_role text;
begin
  if auth.role() <> 'authenticated' or v_uid is null then return null; end if;
  if coalesce((auth.jwt()->>'superAdmin')::boolean,false) then return 'super_admin'; end if;
  if coalesce((auth.jwt()->>'admin')::boolean,false) then return 'admin'; end if;
  select sr.role into v_role from public.profiles p join public.staff_roles sr on sr.user_id=p.id
    where p.firebase_uid=v_uid;
  return v_role;
end;
$$;
revoke all on function public.fitora_staff_role() from public, anon;
grant execute on function public.fitora_staff_role() to authenticated;

create or replace function public.fitora_is_staff() returns boolean
language sql stable set search_path = '' as $$ select public.fitora_staff_role() is not null $$;
create or replace function public.fitora_can_manage_catalog() returns boolean
language sql stable set search_path = '' as $$ select public.fitora_staff_role() in ('super_admin','admin','product_manager') $$;
create or replace function public.fitora_can_manage_inventory() returns boolean
language sql stable set search_path = '' as $$ select public.fitora_staff_role() in ('super_admin','admin','product_manager','inventory_manager') $$;
create or replace function public.fitora_can_manage_orders() returns boolean
language sql stable set search_path = '' as $$ select public.fitora_staff_role() in ('super_admin','admin','order_manager') $$;
create or replace function public.fitora_can_manage_messages() returns boolean
language sql stable set search_path = '' as $$ select public.fitora_staff_role() in ('super_admin','admin','order_manager','customer_support') $$;

drop policy if exists profile_read_own on public.profiles;
create policy profile_read_own on public.profiles for select to authenticated
  using (firebase_uid=auth.jwt()->>'sub' or (select public.fitora_can_manage_messages()));
drop policy if exists orders_owner_or_staff_read on public.orders;
create policy orders_owner_or_staff_read on public.orders for select to authenticated
  using (user_id=(select id from public.profiles where firebase_uid=auth.jwt()->>'sub') or (select public.fitora_can_manage_orders()));
drop policy if exists order_items_owner_or_staff_read on public.order_items;
create policy order_items_owner_or_staff_read on public.order_items for select to authenticated
  using (exists(select 1 from public.orders o where o.id=order_id and
    (o.user_id=(select id from public.profiles where firebase_uid=auth.jwt()->>'sub') or (select public.fitora_can_manage_orders()))));
drop policy if exists messages_customer_read on public.messages;
create policy messages_customer_read on public.messages for select to authenticated
  using (user_id=(select id from public.profiles where firebase_uid=auth.jwt()->>'sub') or (select public.fitora_can_manage_messages()));
drop policy if exists messages_sender_insert on public.messages;
create policy messages_sender_insert on public.messages for insert to authenticated with check (
  (user_id=(select id from public.profiles where firebase_uid=auth.jwt()->>'sub') and sender_kind='customer'
   and (sender_id is null or sender_id=user_id)
   and (order_id is null or exists(select 1 from public.orders o where o.id=order_id and o.user_id=user_id)))
  or ((select public.fitora_can_manage_messages()) and sender_kind='staff'
   and (sender_id is null or sender_id=(select id from public.profiles where firebase_uid=auth.jwt()->>'sub'))));

drop policy if exists product_images_staff_insert on storage.objects;
create policy product_images_staff_insert on storage.objects for insert to authenticated
  with check(bucket_id='product-images' and (select public.fitora_can_manage_catalog()));
drop policy if exists product_images_staff_update on storage.objects;
create policy product_images_staff_update on storage.objects for update to authenticated
  using(bucket_id='product-images' and (select public.fitora_can_manage_catalog()))
  with check(bucket_id='product-images' and (select public.fitora_can_manage_catalog()));
drop policy if exists product_images_staff_delete on storage.objects;
create policy product_images_staff_delete on storage.objects for delete to authenticated
  using(bucket_id='product-images' and (select public.fitora_can_manage_catalog()));

drop policy if exists categories_staff_insert on public.categories;
drop policy if exists categories_staff_update on public.categories;
drop policy if exists categories_staff_delete on public.categories;
create policy categories_staff_insert on public.categories for insert to authenticated with check ((select public.fitora_can_manage_catalog()));
create policy categories_staff_update on public.categories for update to authenticated using ((select public.fitora_can_manage_catalog())) with check ((select public.fitora_can_manage_catalog()));
create policy categories_staff_delete on public.categories for delete to authenticated using ((select public.fitora_can_manage_catalog()));

drop policy if exists products_staff_insert on public.products;
drop policy if exists products_staff_update on public.products;
drop policy if exists products_staff_delete on public.products;
create policy products_staff_insert on public.products for insert to authenticated with check ((select public.fitora_can_manage_catalog()));
create policy products_staff_update on public.products for update to authenticated using ((select public.fitora_can_manage_catalog())) with check ((select public.fitora_can_manage_catalog()));
create policy products_staff_delete on public.products for delete to authenticated using ((select public.fitora_can_manage_catalog()));

drop policy if exists images_staff_insert on public.product_images;
drop policy if exists images_staff_update on public.product_images;
drop policy if exists images_staff_delete on public.product_images;
create policy images_staff_insert on public.product_images for insert to authenticated with check ((select public.fitora_can_manage_catalog()));
create policy images_staff_update on public.product_images for update to authenticated using ((select public.fitora_can_manage_catalog())) with check ((select public.fitora_can_manage_catalog()));
create policy images_staff_delete on public.product_images for delete to authenticated using ((select public.fitora_can_manage_catalog()));

drop policy if exists variants_staff_insert on public.product_variants;
drop policy if exists variants_staff_update on public.product_variants;
drop policy if exists variants_staff_delete on public.product_variants;
create policy variants_staff_insert on public.product_variants for insert to authenticated with check ((select public.fitora_can_manage_catalog()));
create policy variants_staff_update on public.product_variants for update to authenticated using ((select public.fitora_can_manage_inventory())) with check ((select public.fitora_can_manage_inventory()));
create policy variants_staff_delete on public.product_variants for delete to authenticated using ((select public.fitora_can_manage_catalog()));

create or replace function public.fitora_protect_inventory_variant_fields() returns trigger
language plpgsql set search_path = '' as $$
begin
  if public.fitora_staff_role() = 'inventory_manager' and
     (new.product_id,new.sku,new.size,new.color,new.price_bdt,new.stock_confirmed,new.created_at)
     is distinct from
     (old.product_id,old.sku,old.size,old.color,old.price_bdt,old.stock_confirmed,old.created_at) then
    raise exception 'Inventory managers may only change stock' using errcode='42501';
  end if;
  return new;
end;
$$;
drop trigger if exists fitora_protect_inventory_variant_fields on public.product_variants;
create trigger fitora_protect_inventory_variant_fields before update on public.product_variants
  for each row execute function public.fitora_protect_inventory_variant_fields();

drop policy if exists orders_staff_update on public.orders;
create or replace function public.fitora_update_order_status(
  p_order_id uuid, p_expected_status text, p_next_status text
) returns text language plpgsql security definer set search_path = '' as $$
declare v_current_status text; v_item record;
begin
  if auth.role() <> 'authenticated' or not public.fitora_can_manage_orders() then
    raise exception 'Order manager access required' using errcode = '42501';
  end if;
  select status into v_current_status from public.orders where id=p_order_id for update;
  if not found then raise exception 'Order not found' using errcode='P0002'; end if;
  if v_current_status is distinct from p_expected_status then
    raise exception 'Order status changed. Refresh and try again.' using errcode='40001';
  end if;
  if not ((v_current_status='pending' and p_next_status in ('confirmed','cancelled')) or
    (v_current_status='confirmed' and p_next_status in ('processing','cancelled')) or
    (v_current_status='processing' and p_next_status in ('shipped','cancelled')) or
    (v_current_status='shipped' and p_next_status='delivered')) then
    raise exception 'This order status transition is unavailable' using errcode='22023';
  end if;
  if p_next_status='cancelled' then
    for v_item in select variant_id,quantity from public.order_items where order_id=p_order_id and variant_id is not null order by variant_id loop
      update public.product_variants set stock=stock+v_item.quantity where id=v_item.variant_id;
    end loop;
  end if;
  update public.orders set status=p_next_status where id=p_order_id;
  return p_next_status;
end;
$$;
revoke all on function public.fitora_update_order_status(uuid,text,text) from public, anon;
grant execute on function public.fitora_update_order_status(uuid,text,text) to authenticated;

create or replace function public.fitora_update_order_tracking(
  p_order_id uuid, p_carrier text, p_number text, p_url text
) returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.role() <> 'authenticated' or not public.fitora_can_manage_orders() then
    raise exception 'Order manager access required' using errcode='42501';
  end if;
  if nullif(trim(p_carrier),'') is null or length(trim(p_carrier))>80 or
     nullif(trim(p_number),'') is null or length(trim(p_number))>120 or
     (p_url is not null and (length(p_url)>2048 or p_url !~ '^https://')) then
    raise exception 'Enter a valid carrier and tracking number; tracking links must use HTTPS' using errcode='22023';
  end if;
  update public.orders set tracking_carrier=trim(p_carrier), tracking_number=trim(p_number), tracking_url=nullif(trim(p_url),'')
    where id=p_order_id and status in ('shipped','delivered');
  if not found then raise exception 'Only shipped or delivered orders can have tracking details' using errcode='22023'; end if;
end;
$$;
revoke all on function public.fitora_update_order_tracking(uuid,text,text,text) from public, anon;
grant execute on function public.fitora_update_order_tracking(uuid,text,text,text) to authenticated;

create or replace function public.fitora_assign_staff_role(p_firebase_uid text,p_role text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_user_id uuid;
begin
  if auth.role()<>'authenticated' or not coalesce((auth.jwt()->>'superAdmin')::boolean,false) then
    raise exception 'Super-admin access required' using errcode='42501';
  end if;
  if p_firebase_uid is null or length(trim(p_firebase_uid)) not between 1 and 128 or
     p_role not in ('customer','product_manager','inventory_manager','order_manager','customer_support') then
    raise exception 'Choose a valid account and staff role' using errcode='22023';
  end if;
  select id into v_user_id from public.profiles where firebase_uid=trim(p_firebase_uid);
  if not found then raise exception 'The account must sign in once before staff access can be assigned' using errcode='P0002'; end if;
  if p_role='customer' then delete from public.staff_roles where user_id=v_user_id;
  else insert into public.staff_roles(user_id,role) values(v_user_id,p_role)
    on conflict(user_id) do update set role=excluded.role; end if;
end;
$$;
revoke all on function public.fitora_assign_staff_role(text,text) from public, anon;
grant execute on function public.fitora_assign_staff_role(text,text) to authenticated;

create or replace function public.fitora_list_staff_profiles()
returns table(user_id uuid,firebase_uid text,full_name text,role text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.role()<>'authenticated' or not coalesce((auth.jwt()->>'superAdmin')::boolean,false) then
    raise exception 'Super-admin access required' using errcode='42501';
  end if;
  return query select p.id,p.firebase_uid,p.full_name,coalesce(sr.role,'customer')
    from public.profiles p left join public.staff_roles sr on sr.user_id=p.id
    order by p.created_at desc limit 500;
end;
$$;
revoke all on function public.fitora_list_staff_profiles() from public, anon;
grant execute on function public.fitora_list_staff_profiles() to authenticated;

create or replace function public.fitora_my_staff_role() returns text
language sql stable security definer set search_path = '' as $$ select public.fitora_staff_role() $$;
revoke all on function public.fitora_my_staff_role() from public, anon;
grant execute on function public.fitora_my_staff_role() to authenticated;

create or replace function public.fitora_mark_messages_read(p_customer_id uuid) returns integer
language plpgsql security definer set search_path = '' as $$
declare v_uid text:=auth.jwt()->>'sub'; v_reader uuid; v_count integer;
begin
  if auth.role()<>'authenticated' or v_uid is null then raise exception 'Authentication required' using errcode='42501'; end if;
  select id into v_reader from public.profiles where firebase_uid=v_uid;
  if not found then return 0; end if;
  if public.fitora_can_manage_messages() then
    update public.messages set staff_read_at=now() where user_id=p_customer_id and sender_kind='customer' and staff_read_at is null;
  else
    if p_customer_id<>v_reader then raise exception 'Not allowed' using errcode='42501'; end if;
    update public.messages set customer_read_at=now() where user_id=v_reader and sender_kind='staff' and customer_read_at is null;
  end if;
  get diagnostics v_count=row_count; return v_count;
end;
$$;
revoke all on function public.fitora_mark_messages_read(uuid) from public, anon;
grant execute on function public.fitora_mark_messages_read(uuid) to authenticated;

notify pgrst,'reload schema';
commit;
