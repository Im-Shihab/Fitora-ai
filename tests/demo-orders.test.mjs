import test, { after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";

const storage = new Map();
Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
  getItem: key => storage.get(key) ?? null,
  setItem: (key, value) => storage.set(key, value),
  removeItem: key => storage.delete(key),
} });
const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false },
  optimizeDeps: { noDiscovery: true, include: [] }, appType: "custom" });
after(() => server.close());
globalThis.window = { localStorage: globalThis.localStorage };
const { useDemoStore, demoCatalog } = await server.ssrLoadModule("/src/features/catalog/demo-store.ts");
const initial = structuredClone({ categories: useDemoStore.getState().categories,
  products: useDemoStore.getState().products, orders: [] });
beforeEach(() => useDemoStore.setState(structuredClone(initial)));

test("unconfirmed source inventory cannot be ordered", () => {
  const variant = demoCatalog()[0].product_variants[0];
  assert.equal(variant.stock_confirmed,false);
  assert.equal(variant.stock,0);
  assert.throws(()=>useDemoStore.getState().placeOrder([{variantId:variant.id,quantity:1}],{city:"Dhaka"},70),/unavailable/);
  assert.equal(useDemoStore.getState().orders.length,0);
});
test("confirmed stock uses current prices and decreases after an order", () => {
  const variant = demoCatalog()[0].product_variants[0];
  useDemoStore.getState().change(state=>({products:state.products.map(p=>({...p,product_variants:p.product_variants.map(v=>v.id===variant.id?{...v,stock:3,stock_confirmed:true}:v)}))}));
  const id=useDemoStore.getState().placeOrder([{variantId:variant.id,quantity:2,unitPrice:1}],{city:"Dhaka"},70);
  const state=useDemoStore.getState();
  assert.equal(state.orders[0].id,id);
  assert.equal(state.orders[0].total_bdt,variant.price_bdt*2+70);
  assert.equal(demoCatalog()[0].product_variants[0].stock,1);
});
test("failed demo order leaves stock and orders unchanged", () => {
  const variant = demoCatalog()[0].product_variants[0];
  useDemoStore.getState().change(state=>({products:state.products.map(p=>({...p,product_variants:p.product_variants.map(v=>v.id===variant.id?{...v,stock:3,stock_confirmed:true}:v)}))}));
  assert.throws(() => useDemoStore.getState().placeOrder([
    {variantId: variant.id, quantity: 1}, {variantId: "missing-variant", quantity: 999},
  ], {}, 70), /unavailable/);
  assert.equal(demoCatalog()[0].product_variants[0].stock, 3);
  assert.equal(useDemoStore.getState().orders.length, 0);
});
