import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(
  "supabase/migrations/20261231170000_complete_grants_security_and_features.sql",
  "utf8",
);
const paymentFn = readFileSync("supabase/functions/fitora-payment/index.ts", "utf8");
const discoveryData = readFileSync("src/features/discovery/discovery-data.ts", "utf8");
const forYouPage = readFileSync("src/features/discovery/for-you-page.tsx", "utf8");
const shoppingSync = readFileSync("src/features/cart/shopping-cloud-sync.tsx", "utf8");
const authPages = readFileSync("src/features/auth/auth-pages.tsx", "utf8");

test("complete grants migration grants explicit Data API access without exposing direct order/staff mutations", () => {
  assert.match(migration, /grant select on table[\s\S]*?public\.delivery_zones[\s\S]*?to anon, authenticated/i);
  assert.match(migration, /grant update \(full_name, phone\) on table public\.profiles to authenticated/i);
  assert.match(migration, /grant select on table[\s\S]*?public\.orders[\s\S]*?public\.order_items[\s\S]*?public\.staff_roles[\s\S]*?to authenticated/i);
  assert.match(migration, /revoke insert, update, delete on table[\s\S]*?public\.orders[\s\S]*?public\.order_items[\s\S]*?public\.staff_roles[\s\S]*?from anon, authenticated/i);
  assert.match(migration, /grant insert, update, delete on table[\s\S]*?public\.categories[\s\S]*?public\.products[\s\S]*?public\.product_images[\s\S]*?public\.product_variants[\s\S]*?to authenticated/i);
});

test("RBAC helpers are anon-safe, avoid deprecated auth.role(), and protect messages order_id for staff and customers", () => {
  assert.doesNotMatch(migration, /auth\.role\(\)/i);
  assert.match(migration, /grant execute on function public\.fitora_staff_role\(\) to anon, authenticated/i);
  assert.match(migration, /fitora_is_verified_user\(\)/i);
  const msgPolicy = migration.match(/create policy messages_sender_insert[\s\S]*?;\s*\n/);
  assert.ok(msgPolicy, "messages_sender_insert policy should exist");
  const matches = msgPolicy[0].match(/o\.id = messages\.order_id and o\.user_id = messages\.user_id/g) ?? [];
  assert.equal(matches.length, 2, "Both customer and staff branches must enforce order belongs to messages.user_id");
});

test("inventory audit log, active category checkout guard, customer cancellation, and COD receipt confirmation exist", () => {
  assert.match(migration, /create table if not exists public\.inventory_movements/i);
  assert.match(migration, /revoke insert, update, delete on table public\.inventory_movements from anon, authenticated/i);
  assert.match(migration, /join public\.categories c on c\.id = p\.category_id[\s\S]*?and p\.is_active[\s\S]*?and c\.is_active/i);
  assert.match(migration, /create or replace function public\.fitora_cancel_own_order/i);
  assert.match(migration, /create or replace function public\.fitora_mark_cod_paid/i);
  assert.match(migration, /payment_method = 'cash_on_delivery'\s+and status = 'delivered'\s+and payment_status = 'pending'/i);
  assert.match(migration, /if v_method <> 'cash_on_delivery' then/i);
});

test("payment edge function validates UUID and prevents overwriting an existing transaction ID", () => {
  assert.match(paymentFn, /uuidPattern\.test\(input\.requestId\)/);
  assert.match(paymentFn, /if \(order\.payment_transaction_id\)/);
  assert.match(paymentFn, /\.is\("payment_transaction_id", null\)/);
});

test("For You resolves profile UUID instead of passing Firebase UID to orders.user_id", () => {
  assert.match(discoveryData, /fitora_ensure_profile/);
  assert.match(discoveryData, /\.eq\("user_id", profileId\)/);
  assert.doesNotMatch(forYouPage, /fetchOrderPreferences\(userId!/);
  assert.match(forYouPage, /user\.emailVerified/);
});

test("ShoppingCloudSync captures guest cart before clearing and staff login uses unified role resolver", () => {
  const captureIdx = shoppingSync.indexOf("const prior = store.getState();");
  const clearIdx = shoppingSync.indexOf("clear();", captureIdx);
  assert.ok(captureIdx >= 0 && clearIdx > captureIdx, "Guest items must be captured before clearing store state");
  assert.match(authPages, /resolveStaffRole/);
  assert.match(authPages, /defaultAdminRouteForRole/);
});
