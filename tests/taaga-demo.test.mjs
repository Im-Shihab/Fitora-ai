import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const products = JSON.parse(readFileSync("src/features/catalog/taaga-demo.json", "utf8"));
test("Taaga demo records have unique SKUs and source links", () => {
  assert.equal(new Set(products.map(p => p.sku)).size, products.length);
  for (const product of products) {
    assert.match(product.source, /^https:\/\/www\.aarong\.com\/bgd\//);
    assert.ok(product.name && product.images.length);
  }
});
test("Taaga gallery files exist locally", () => {
  for (const product of products) {
    for (const image of product.images) {
      assert.ok(image.startsWith("/taaga-demo/"));
      assert.ok(existsSync("public" + image), image);
    }
  }
});
