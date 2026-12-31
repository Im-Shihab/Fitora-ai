import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source=JSON.parse(readFileSync("src/features/catalog/data/taaga-products.json","utf8"));
const products=source.products;
const seed=readFileSync("supabase/seeds/taaga-products.sql","utf8");

test("imports exactly the 30 unique user-provided Taaga products",()=>{
  assert.equal(source.total_products,30);
  assert.equal(products.length,30);
  assert.equal(new Set(products.map(p=>p.sku)).size,30);
  assert.equal(new Set(products.map(p=>p.category)).size,7);
  for(const p of products) {
    assert.ok(p.title&&p.description&&p.sku);
    assert.ok(Number.isFinite(p.price_bdt)&&p.price_bdt>0);
    assert.match(p.product_url,/^https:\/\/www\.aarong\.com\//);
    assert.match(p.image_url,/^https:\/\/media\.aarong\.com\//);
  }
});

test("keeps unprovided size and stock unknown instead of fabricating availability",()=>{
  assert.equal(products.filter(p=>p.sizes.length>0).length,5);
  assert.equal(products.filter(p=>p.specs_verified).length,7);
  assert.match(seed,/stock_confirmed\) select[\s\S]*?,0,false/);
  assert.doesNotMatch(seed,/Demo inventory and size availability are simulated/);
});

test("seed replaces the former demo SKUs and contains every supplied product",()=>{
  for(const p of products) assert.ok(seed.includes(`'${p.sku}'`),p.sku);
  assert.match(seed,/delete from public\.products where slug in/);
});
