import test, { after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";

const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true, include: [] }, appType: "custom" });
after(() => server.close());
const { readFilters, writeFilters, filterProducts, PAGE_SIZE } = await server.ssrLoadModule("/src/features/catalog/catalog-filters.ts");

const product = (slug, variants, ratings, category = "tops") => ({
  id: slug, slug, name: slug, description: "", created_at: "2026-01-01T00:00:00Z",
  categories: { id: category, slug: category, name: category },
  product_images: [], product_variants: variants.map(([size, color, price_bdt]) => ({ size, color, price_bdt, stock: 5 })),
  product_reviews: ratings.map(rating => ({ rating })),
});
const products = [
  product("alpha", [["S","Red",100],["L","Blue",200]], [5,3]),
  product("beta", [["M","Blue",150]], [5], "bottoms"),
  product("gamma", [["S","Blue",300]], []),
];
const filters = (query = "") => readFilters(new URLSearchParams(query));

test("URL filters round trip and invalid values fall back", () => {
  const parsed = filters("q=linen&category=tops&size=S&color=Red&min=100&max=300&rating=4&sort=price-asc&page=2");
  assert.deepEqual(readFilters(writeFilters(parsed)), parsed);
  assert.equal(filters("page=-1&rating=9&sort=unknown&min=-3").page, 1);
  assert.equal(filters("page=-1&rating=9&sort=unknown&min=-3").rating, "");
  assert.equal(filters("page=-1&rating=9&sort=unknown&min=-3").min, "");
  assert.equal(PAGE_SIZE, 12);
});
test("size, color and price must match the same variant", () => {
  assert.deepEqual(filterProducts(products, filters("size=S&color=Blue&max=250")).map(p => p.slug), []);
  assert.deepEqual(filterProducts(products, filters("size=S&color=Blue&min=250")).map(p => p.slug), ["gamma"]);
});
test("rating uses the average and excludes unrated products", () => {
  assert.deepEqual(filterProducts(products, filters("rating=4&sort=rating")).map(p => p.slug), ["beta","alpha"]);
});
test("price sorting uses matching variants and category search combines", () => {
  assert.deepEqual(filterProducts(products, filters("color=Blue&sort=price-asc")).map(p => p.slug), ["beta","alpha","gamma"]);
  assert.deepEqual(filterProducts(products, filters("q=alpha&category=tops")).map(p => p.slug), ["alpha"]);
});
