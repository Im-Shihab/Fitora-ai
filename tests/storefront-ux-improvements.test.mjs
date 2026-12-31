import test, { after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { createServer } from "vite";

const root = process.cwd();
const read = rel => readFileSync(path.join(root, rel), "utf8");

const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true, include: [] }, appType: "custom" });
after(() => server.close());

const { compareSizes, customerFacingSizes, productCountLabel } = await server.ssrLoadModule("/src/features/catalog/catalog-filters.ts");
const { formatBdt, formatBdtWhole } = await server.ssrLoadModule("/src/features/catalog/catalog-data.ts");

test("sizes sort naturally and hide Unspecified unless explicitly selected", () => {
  const sorted = ["XL", "M", "Unspecified", "XS", "3XL", "S", "XXL", "L"].sort(compareSizes);
  assert.deepEqual(sorted, ["XS", "S", "M", "L", "XL", "XXL", "3XL", "Unspecified"]);
  assert.deepEqual(customerFacingSizes(["XL", "Unspecified", "S", "M"]), ["S", "M", "XL"]);
  assert.deepEqual(customerFacingSizes(["XL", "Unspecified", "S"], "Unspecified"), ["S", "XL", "Unspecified"]);
});

test("product count label handles singular and plural grammar", () => {
  assert.equal(productCountLabel(0), "0 products");
  assert.equal(productCountLabel(1), "1 product");
  assert.equal(productCountLabel(12), "12 products");
});

test("whole-taka formatter rounds display prices while exact formatter keeps decimals", () => {
  assert.equal(formatBdtWhole(2490), "৳ 2,490");
  assert.equal(formatBdtWhole(2490.4), "৳ 2,490");
  assert.equal(formatBdtWhole(2490.6), "৳ 2,491");
  assert.equal(formatBdt(99.95), "৳ 99.95");
});

test("no storefront component still displays 'Availability unconfirmed'", () => {
  for (const rel of [
    "src/features/catalog/catalog-components.tsx",
    "src/features/catalog/product-page.tsx",
  ]) {
    const src = read(rel);
    assert.ok(!src.includes("Availability unconfirmed"), `${rel} must not contain 'Availability unconfirmed'`);
  }
});

test("categories page includes all DB categories with real cover photos in a 4-column grid", () => {
  const src = read("src/features/catalog/categories-page.tsx");
  assert.ok(!src.includes('!category.slug.startsWith("mens-")'), "Men's categories must not be filtered out");
  assert.ok(src.includes("fetchCatalog"), "Categories page should fetch catalog for real cover photos");
  assert.ok(src.includes("cover={coverForCategory"), "CategoryTile must receive cover prop");
  assert.ok(src.includes("category-all-grid"), "Categories page should use balanced 4-column grid class");
});

test("product detail moves source link below specs and keeps try-on & 44px tap targets", () => {
  const tsx = read("src/features/catalog/product-page.tsx");
  const css = read("src/features/catalog/product-page.css");
  const addIdx = tsx.indexOf("Add to bag");
  const tryOnIdx = tsx.indexOf("<TryOnSection");
  const sourceIdx = tsx.indexOf("product.source_url && <p");
  assert.ok(addIdx > 0 && tryOnIdx > addIdx && sourceIdx > tryOnIdx, "Try-on should sit near purchase actions and source link below specs");
  assert.match(css, /\.option-row button\s*\{[^}]*min-height:\s*44px/);
  assert.match(css, /\.option-row button\s*\{[^}]*min-width:\s*44px/);
});

test("try-on page keeps honest Coming soon status with studio preview", () => {
  const src = read("src/features/catalog/try-on-coming-soon.tsx");
  assert.ok(src.includes("Coming soon"));
  assert.ok(src.includes("/fitora-virtual-fitting-studio.png"));
  assert.ok(src.includes("not live yet"));
});

test("footer lists both Women's and Men's categories and keeps honest notes", () => {
  const src = read("src/components/storefront-footer.tsx");
  assert.ok(src.includes("womenCategories"));
  assert.ok(src.includes("menCategories"));
  assert.ok(src.includes("mens-shirts"));
  assert.ok(src.includes("panjabi-waistcoats"));
  assert.ok(src.includes("Shopping Bag"));
  assert.ok(src.includes("profile links coming soon"));
});

test("cart, wishlist, and checkout share consistent Shopping Bag empty-state copy", () => {
  const cart = read("src/features/cart/cart-content.tsx");
  const wishlist = read("src/features/discovery/wishlist-page.tsx");
  const checkout = read("src/features/checkout/checkout-page.tsx");
  assert.ok(cart.includes("Your bag is empty") && cart.includes("EmptyCatalog"));
  assert.ok(wishlist.includes("Your wishlist is empty") && wishlist.includes("Explore the collection"));
  assert.ok(checkout.includes("Your bag is empty") && !checkout.includes("Back to cart"));
});

test("auth pages redirect already authenticated verified users", () => {
  const src = read("src/features/auth/auth-pages.tsx");
  assert.ok(src.includes("user?.emailVerified"));
  assert.ok(src.includes('<Navigate replace to={target} />'));
});
