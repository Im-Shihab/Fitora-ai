-- Run only against a disposable local database containing the checkout draft.
-- Supply an existing local profile UUID with psql -v test_customer_id=UUID.
\set ON_ERROR_STOP on
begin;
create temporary table order_test_context (customer_id uuid) on commit drop;
insert into order_test_context values (:'test_customer_id'::uuid);

do $$
declare
  customer uuid;
  category uuid;
  product uuid;
  variant uuid;
  created_order uuid;
  address jsonb := '{"recipient_name":"Test Shopper","phone":"01712345678","address_line":"Test Road","city":"Dhaka"}';
  actual numeric;
  remaining integer;
begin
  select customer_id into customer from order_test_context;
  insert into public.categories(name, slug)
    values ('Order test', 'order-test-' || gen_random_uuid()::text) returning id into category;
  insert into public.products(category_id, name, slug)
    values (category, 'Test shirt', 'test-shirt-' || gen_random_uuid()::text) returning id into product;
  insert into public.product_variants(product_id, sku, size, color, price_bdt, stock)
    values (product, 'test-' || gen_random_uuid()::text, 'M', 'Blue', 99.95, 4) returning id into variant;

  created_order := public.draft_create_cod_order(customer, address, 'dhaka',
    jsonb_build_array(jsonb_build_object('variant_id', variant, 'quantity', 1),
                      jsonb_build_object('variant_id', variant, 'quantity', 2)));
  select subtotal_bdt into actual from public.orders where id = created_order;
  if actual is distinct from 299.85::numeric then raise exception 'Unexpected subtotal: %', actual; end if;
  select stock into remaining from public.product_variants where id = variant;
  if remaining is distinct from 1 then raise exception 'Unexpected remaining stock: %', remaining; end if;
  select sum(quantity) into actual from public.order_items where order_id = created_order;
  if actual is distinct from 3::numeric then raise exception 'Unexpected item quantity: %', actual; end if;

  begin
    perform public.draft_create_cod_order(customer, address, 'dhaka',
      jsonb_build_array(jsonb_build_object('variant_id', variant, 'quantity', 2)));
    raise exception 'Expected insufficient stock failure';
  exception when others then
    if sqlerrm <> 'A selected variant is unavailable or has insufficient stock' then raise; end if;
  end;
  select stock into remaining from public.product_variants where id = variant;
  if remaining is distinct from 1 then raise exception 'Failed order changed stock'; end if;
end;
$$;
rollback;
