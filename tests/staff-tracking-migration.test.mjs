import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync("supabase/migrations/20261231163000_staff_permissions_and_order_tracking.sql", "utf8");

test("role assignment remains super-admin only and preserves explicit least-privilege roles", () => {
  assert.match(migration, /fitora_assign_staff_role[\s\S]*?not coalesce\(\(auth\.jwt\(\)->>'superAdmin'\)::boolean,false\)/i);
  assert.match(migration, /'product_manager','inventory_manager','order_manager','customer_support'/i);
  assert.match(migration, /Inventory managers may only change stock/i);
  assert.match(migration, /fitora_can_manage_catalog\(\)/i);
  assert.match(migration, /fitora_can_manage_orders\(\)/i);
});

test("shipment tracking is server validated and only attached to shipped orders", () => {
  assert.match(migration, /tracking_url is null or \(length\(tracking_url\) <= 2048 and tracking_url ~ '\^https:\/\/'\)/i);
  assert.match(migration, /fitora_update_order_tracking[\s\S]*?fitora_can_manage_orders\(\)/i);
  assert.match(migration, /status in \('shipped','delivered'\)/i);
});

test("online orders reuse secure server-priced checkout and validate amounts before marking paid", () => {
  assert.match(migration, /fitora_create_online_order_once[\s\S]*?fitora_create_cod_order_once/i);
  const payment = readFileSync("supabase/functions/fitora-payment/index.ts", "utf8");
  assert.match(payment, /fitora_create_online_order_once/);
  assert.match(payment, /validationserverAPI\.php/);
  assert.match(payment, /Math\.round\(amount \* 100\).*Math\.round\(Number\(order\.total_bdt\) \* 100\)/);
  assert.match(payment, /payment_status: "paid"/);
  assert.match(payment, /risk_level/);
});

test("role-specific RLS does not give catalog staff order or support permissions", () => {
  assert.match(migration, /create policy products_staff_update[\s\S]*?fitora_can_manage_catalog/);
  assert.match(migration, /create policy orders_owner_or_staff_read[\s\S]*?fitora_can_manage_orders/);
  assert.match(migration, /create policy messages_customer_read[\s\S]*?fitora_can_manage_messages/);
});
