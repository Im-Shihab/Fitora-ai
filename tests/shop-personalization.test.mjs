import test, { after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";

const server = await createServer({
  server: { middlewareMode: true, hmr: false, ws: false },
  optimizeDeps: { noDiscovery: true, include: [] },
  appType: "custom",
});
after(() => server.close());

const { interleaveBalancedCatalog, rankShopProducts } = await server.ssrLoadModule("/src/features/discovery/recommendations.ts");
const { filterProducts, readFilters, writeFilters } = await server.ssrLoadModule("/src/features/catalog/catalog-filters.ts");

function makeProduct(id, brand, category, color, price, createdAt = "2026-12-31T00:00:00Z") {
  return {
    id,
    slug: id,
    name: id,
    brand,
    description: "",
    created_at: createdAt,
    categories: { id: category, slug: category, name: category },
    product_images: [],
    product_variants: [{ id: `${id}-v`, sku: id, size: "M", color, price_bdt: price, stock: 5, stock_confirmed: true }],
    product_reviews: [],
  };
}

const mixedCatalog = [
  ...Array.from({ length: 6 }, (_, i) => makeProduct(`w-dress-${i}`, "Taaga", "dresses", "Maroon", 2500, "2026-12-30T00:00:00Z")),
  ...Array.from({ length: 6 }, (_, i) => makeProduct(`w-tunic-${i}`, "Taaga", "tunics", "Ivory", 1800, "2026-12-30T00:00:00Z")),
  ...Array.from({ length: 12 }, (_, i) => makeProduct(`m-shirt-${i}`, "Taaga Man", "mens-shirts", "Navy", 2200, "2026-12-31T00:00:00Z")),
];

test("cold-start /fitora/shop shows a balanced mix of women's and men's products on page 1", () => {
  const filters = readFilters(new URLSearchParams(""));
  assert.equal(filters.sort, "recommended");
  assert.equal(writeFilters(filters).get("sort"), null);

  const page1 = filterProducts(mixedCatalog, filters, []).slice(0, 12);
  const womenCount = page1.filter(p => p.brand === "Taaga").length;
  const menCount = page1.filter(p => p.brand === "Taaga Man").length;
  assert.equal(womenCount, 6);
  assert.equal(menCount, 6);
  assert.ok(new Set(page1.map(p => p.categories?.slug)).size >= 3);
});

test("interleaveBalancedCatalog alternates brands cleanly", () => {
  const mixed = interleaveBalancedCatalog(mixedCatalog);
  assert.equal(mixed[0].brand, "Taaga");
  assert.equal(mixed[1].brand, "Taaga Man");
  assert.equal(mixed[2].brand, "Taaga");
  assert.equal(mixed[3].brand, "Taaga Man");
});

test("wishlisting a women's dress personalizes shop ranking toward matching styles while keeping all products", () => {
  const ranked = rankShopProducts(mixedCatalog, [{ productId: "w-dress-0", source: "wishlist" }]);
  assert.equal(ranked.personalized, true);
  assert.deepEqual(ranked.sources, ["wishlist"]);
  assert.equal(ranked.products.length, mixedCatalog.length);
  const top4 = ranked.products.slice(0, 4);
  assert.ok(top4.filter(p => p.brand === "Taaga").length >= 3, "Expected women's items to rank at top");
  assert.equal(ranked.products[0].categories?.slug, "dresses");
});

test("wishlisting a men's shirt adapts shop ranking toward men's styles", () => {
  const ranked = rankShopProducts(mixedCatalog, [{ productId: "m-shirt-0", source: "wishlist" }]);
  assert.equal(ranked.personalized, true);
  const top4 = ranked.products.slice(0, 4);
  assert.ok(top4.filter(p => p.brand === "Taaga Man").length >= 3, "Expected men's items to rank at top");
});

test("explicit sort options override recommended mix", () => {
  const newest = filterProducts(mixedCatalog, readFilters(new URLSearchParams("sort=newest")), [{ productId: "w-dress-0", source: "wishlist" }]);
  assert.equal(newest[0].brand, "Taaga Man");
  const cheapest = filterProducts(mixedCatalog, readFilters(new URLSearchParams("sort=price-asc")), []);
  assert.equal(cheapest[0].categories?.slug, "tunics");
});
