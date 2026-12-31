import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const fixSql = readFileSync("supabase/migrations/20270101000000_fix_anon_cms_grants_and_review_policies.sql", "utf8");
const checkoutData = readFileSync("src/features/checkout/checkout-data.ts", "utf8");
const checkoutPage = readFileSync("src/features/checkout/checkout-page.tsx", "utf8");

test("Phase 1 migration grants anon EXECUTE on CMS RLS helpers and merges review policies", () => {
  assert.match(fixSql, /grant execute on function public\.fitora_is_admin\(\) to anon, authenticated/i);
  assert.match(fixSql, /grant execute on function public\.fitora_can_manage_catalog\(\) to anon, authenticated/i);
  assert.match(fixSql, /create policy reviews_owner_or_staff_update/i);
  assert.match(fixSql, /create policy reviews_owner_or_staff_delete/i);
});

test("Checkout coupon flow validates server-side and uses atomic coupon RPC", () => {
  assert.match(checkoutPage, /validateCouponRemote/);
  assert.match(checkoutData, /fitora_create_cod_order_with_coupon/);
  assert.match(checkoutData, /p_coupon_code: cleanCoupon/);
});
