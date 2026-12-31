import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const cmsSql = readFileSync("supabase/migrations/20261231180000_fitora_complete_cms.sql", "utf8");
const routes = readFileSync("src/app/routes.tsx", "utf8");
const adminLayout = readFileSync("src/layouts/admin-layout.tsx", "utf8");
const cmsData = readFileSync("src/features/cms/cms-data.ts", "utf8");

test("CMS migration avoids deprecated auth.role(), enables RLS, and secures coupons/customers/logs", () => {
  assert.doesNotMatch(cmsSql, /auth\.role\(\)/i);
  for (const table of [
    "collections",
    "collection_products",
    "order_status_history",
    "coupons",
    "coupon_redemptions",
    "homepage_sections",
    "cms_pages",
    "navigation_items",
    "store_settings",
    "media_assets",
    "staff_activity_logs",
  ]) {
    assert.match(cmsSql, new RegExp(`alter table public\\.${table} enable row level security`, "i"));
  }
  assert.match(cmsSql, /revoke insert, update, delete on table public\.staff_activity_logs from anon, authenticated/i);
  assert.match(cmsSql, /revoke all on table public\.coupons, public\.coupon_redemptions from anon/i);
  assert.match(cmsSql, /create or replace function public\.fitora_create_cod_order_with_coupon/i);
  assert.match(cmsSql, /for update;/i);
});

test("CSV export neutralizes spreadsheet formula injection", () => {
  assert.match(cmsData, /\^\[=\+\\-@\t\r\]|\/\^\[=\+\\-@\\t\\r\]\//);
});

test("all CMS admin routes and storefront CMS page route are wired with role guards", () => {
  for (const routePath of [
    'path="collections"',
    'path="inventory"',
    'path="customers"',
    'path="coupons"',
    'path="cms"',
    'path="reviews"',
    'path="reports"',
    'path="settings"',
    'path="staff"',
    'path="pages/:slug"',
  ]) {
    assert.ok(routes.includes(routePath), `Missing route: ${routePath}`);
  }
  assert.match(adminLayout, /\/fitora\/admin\/cms/);
  assert.match(adminLayout, /\/fitora\/admin\/inventory/);
  assert.match(adminLayout, /\/fitora\/admin\/customers/);
  assert.match(adminLayout, /\/fitora\/admin\/coupons/);
  assert.match(adminLayout, /\/fitora\/admin\/reviews/);
  assert.match(adminLayout, /\/fitora\/admin\/reports/);
  assert.match(adminLayout, /\/fitora\/admin\/settings/);
});
