import test, { after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";

const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true, include: [] }, appType: "custom" });
after(() => server.close());
const { recommend } = await server.ssrLoadModule("/src/features/discovery/recommendations.ts");
function product(id, category, color, price, reviews = 0) {
  return { id, slug: id, name: id, description: "", created_at: "2026-01-01",
    categories: { id: category, name: category, slug: category }, product_images: [],
    product_variants: [{ size: "M", color, price_bdt: price, stock: 4 }],
    product_reviews: Array.from({ length: reviews }, () => ({ rating: 5 })) };
}
test("wishlist matches rank first, explain the match and omit saved products", () => {
  const products = [product("saved", "tops", "Blue", 1000), product("match", "tops", "blue", 1100), product("other", "bags", "Red", 3000, 9)];
  const result = recommend(products, [{ productId: "saved", source: "wishlist" }]);
  assert.equal(result[0].product.id, "match");
  assert.equal(result[0].reason, "Same category as your wishlist");
  assert.ok(!result.some(item => item.product.id === "saved"));
});
test("new users receive review-count fallback with clear explanations", () => {
  const result = recommend([product("new", "tops", "Red", 100), product("popular", "bags", "Blue", 900, 4)], []);
  assert.equal(result[0].product.id, "popular");
  assert.match(result[0].reason, /review count/);
});
test("order and view signals explain color and price matches", () => {
  const products = [product("order", "tops", "Blue", 1000), product("color", "bags", "Blue", 3000), product("price", "shoes", "Red", 1050)];
  const result = recommend(products, [{ productId: "order", source: "order", color: "Blue", price: 1000 }]);
  assert.equal(result.find(item => item.product.id === "color").reason, "A color from a past order");
  assert.equal(result.find(item => item.product.id === "price").reason, "Similar price to a past order");
});
