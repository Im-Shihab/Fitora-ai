import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const adminLayout = readFileSync("src/layouts/admin-layout.tsx", "utf8");
const adminCss = readFileSync("src/features/admin/admin.css", "utf8");
const dashboard = readFileSync("src/features/admin/dashboard-page.tsx", "utf8");
const adminData = readFileSync("src/features/admin/admin-data.ts", "utf8");

test("admin shell implements grouped RBAC sidebar, collapse, header search, notifications, and profile menu", () => {
  for (const group of ['label: "Overview"', 'label: "Sales"', 'label: "Catalog"', 'label: "Content"', 'label: "System"']) {
    assert.ok(adminLayout.includes(group), `Missing sidebar group: ${group}`);
  }
  for (const route of [
    "/fitora/admin",
    "/fitora/admin/reports",
    "/fitora/admin/messages",
    "/fitora/admin/orders",
    "/fitora/admin/customers",
    "/fitora/admin/coupons",
    "/fitora/admin/products",
    "/fitora/admin/categories",
    "/fitora/admin/collections",
    "/fitora/admin/inventory",
    "/fitora/admin/cms",
    "/fitora/admin/reviews",
    "/fitora/admin/staff",
    "/fitora/admin/settings",
  ]) {
    assert.ok(adminLayout.includes(`to: "${route}"`), `Missing nav route: ${route}`);
  }
  assert.match(adminLayout, /fitora-admin-sidebar-collapsed/);
  assert.match(adminLayout, /adm-mobile-menu-btn/);
  assert.match(adminLayout, /adm-bottom-nav/);
  assert.match(adminLayout, /Search admin pages/);
  assert.match(adminLayout, /Notifications/);
  assert.match(adminLayout, /Account menu/);
  assert.match(adminLayout, /item\.roles\.includes\(role\)/);
});

test("admin design system uses Fitora burgundy, warm stone canvas, and scoped sans-serif typography", () => {
  assert.match(adminCss, /--adm-canvas:\s*#f9f7f4/i);
  assert.match(adminCss, /--adm-brand:\s*#742d45/i);
  assert.match(adminCss, /\.admin-shell h1,\s*\.admin-shell h2,\s*\.admin-shell h3,\s*\.admin-shell h4\s*\{\s*font-family:\s*var\(--font-body\);/i);
  assert.match(adminCss, /font-variant-numeric:\s*tabular-nums/i);
  assert.match(adminCss, /\.admin-shell\.is-collapsed \.adm-sidebar/);
  assert.match(adminCss, /\.adm-bottom-nav/);
});

test("dashboard renders 6 clickable KPI cards, 14/30-day interactive chart, and real data panels", () => {
  const kpiCount = (dashboard.match(/<AdminKpiCard\b/g) ?? []).length;
  assert.equal(kpiCount, 6, "Expected exactly 6 KPI cards on dashboard overview");
  for (const label of [
    "Total revenue",
    "Total orders",
    "Total customers",
    "Total products",
    "Pending orders",
    "Low / unconfirmed stock",
  ]) {
    assert.ok(dashboard.includes(label), `Missing KPI card: ${label}`);
  }
  assert.match(dashboard, /setChartDays\(14\)/);
  assert.match(dashboard, /setChartDays\(30\)/);
  assert.match(dashboard, /adm-chart-tooltip/);
  assert.match(dashboard, /Top-selling products/);
  assert.match(dashboard, /Recent orders/);
  assert.match(dashboard, /Recent activity/);
  assert.match(dashboard, /Low &amp; unconfirmed stock/);
  assert.match(dashboard, /adm-mobile-orders/);
  assert.match(adminData, /export async function adminTopProducts/);
  assert.match(adminData, /export async function adminRecentMessages/);
  assert.match(adminData, /export async function adminRecentStaffActivity/);
  assert.match(dashboard, /adm-quick-actions/);
});

test("all management pages use shared modern admin components and confirm dialogs", () => {
  const products = readFileSync("src/features/admin/products-admin.tsx", "utf8");
  const orders = readFileSync("src/features/admin/orders-admin.tsx", "utf8");
  const inventory = readFileSync("src/features/admin/inventory-admin.tsx", "utf8");
  const categories = readFileSync("src/features/admin/categories-admin.tsx", "utf8");
  const collections = readFileSync("src/features/admin/collections-admin.tsx", "utf8");
  const customers = readFileSync("src/features/admin/customers-admin.tsx", "utf8");
  const coupons = readFileSync("src/features/admin/coupons-admin.tsx", "utf8");
  const reviews = readFileSync("src/features/admin/reviews-admin.tsx", "utf8");
  const reports = readFileSync("src/features/admin/reports-admin.tsx", "utf8");
  const staff = readFileSync("src/features/admin/staff-admin.tsx", "utf8");
  const settings = readFileSync("src/features/admin/settings-admin.tsx", "utf8");
  const cms = readFileSync("src/features/admin/cms-admin.tsx", "utf8");
  const messages = readFileSync("src/features/messages/messages-pages.tsx", "utf8");

  for (const [name, src] of [
    ["products", products],
    ["orders", orders],
    ["inventory", inventory],
    ["categories", categories],
    ["collections", collections],
    ["customers", customers],
    ["coupons", coupons],
    ["reviews", reviews],
  ]) {
    assert.match(src, /AdminStatusTabs/, `${name} should use AdminStatusTabs`);
    assert.match(src, /AdminSearchInput/, `${name} should use AdminSearchInput`);
    assert.match(src, /AdminBadge/, `${name} should use AdminBadge`);
  }
  for (const [name, src] of [
    ["collections", collections],
    ["customers", customers],
    ["coupons", coupons],
    ["reviews", reviews],
    ["cms", cms],
    ["products", products],
  ]) {
    assert.match(src, /AdminConfirmDialog/, `${name} should confirm destructive actions`);
  }
  assert.match(inventory, /AdminKpiCard/);
  assert.match(customers, /AdminKpiCard/);
  assert.match(reviews, /AdminKpiCard/);
  assert.match(reports, /AdminKpiCard/);
  assert.match(staff, /AdminBadge/);
  assert.match(settings, /Virtual Try-On/);
  assert.match(settings, /Coming Soon/);
  assert.match(messages, /AdminSearchInput/);
});
