import test, { after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";

const memory = new Map();
Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
  getItem: key => memory.get(key) ?? null,
  setItem: (key, value) => memory.set(key, value),
  removeItem: key => memory.delete(key),
} });
const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true, include: [] }, appType: "custom" });
after(() => server.close());
globalThis.window = { localStorage: globalThis.localStorage };
const { useShopping, cartSubtotal } = await server.ssrLoadModule("/src/stores/shopping.ts");
const line = {
  productId: "p1", variantId: "v1", slug: "tee", name: "Tee", size: "M", color: "Blue",
  price: 99.95, unitPrice: 99.95, stock: 3, quantity: 1,
};
beforeEach(() => useShopping.setState({ cart: [], wishlist: [] }));

test("adding and editing quantities respects stock", () => {
  const actions = useShopping.getState();
  assert.equal(actions.addCart(line), true);
  assert.equal(actions.addCart({...line, quantity: 3}), false);
  actions.setQuantity("v1", 100);
  assert.equal(useShopping.getState().cart[0].quantity, 3);
  actions.setQuantity("v1", 0);
  assert.equal(useShopping.getState().cart[0].quantity, 1);
  actions.removeCart("v1");
  assert.equal(useShopping.getState().cart.length, 0);
});
test("availability refresh adjusts quantity and price and marks missing variants", () => {
  const actions = useShopping.getState();
  actions.addCart({...line, quantity: 3});
  actions.updateAvailability(["v1"], [{ id: "v1", stock: 2, price_bdt: 110 }]);
  assert.equal(useShopping.getState().cart[0].quantity, 2);
  assert.equal(useShopping.getState().cart[0].unitPrice, 110);
  actions.updateAvailability(["v1"], []);
  assert.equal(useShopping.getState().cart[0].stock, 0);
});
test("unconfirmed inventory is treated as unavailable in the cart", () => {
  const actions = useShopping.getState();
  actions.addCart({...line, quantity: 2});
  actions.updateAvailability(["v1"], [{id:"v1",stock:8,price_bdt:99.95,stock_confirmed:false}]);
  assert.equal(useShopping.getState().cart[0].stock, 0);
});
test("subtotal uses minor units and cart persists locally", () => {
  useShopping.getState().addCart({...line, quantity: 3});
  assert.equal(cartSubtotal(useShopping.getState().cart), 299.85);
  assert.equal(JSON.parse(memory.get("fitora-shopping-v1")).state.cart[0].quantity, 3);
});

test("subtotal handles an empty cart and multiple decimal-priced lines", () => {
  assert.equal(cartSubtotal([]), 0);
  assert.equal(cartSubtotal([
    {...line, unitPrice: 19.99, quantity: 3},
    {...line, variantId: "v2", unitPrice: 10.10, quantity: 2},
  ]), 80.17);
});

test("subtotal reflects refreshed prices and quantities", () => {
  const cart = useShopping.getState();
  cart.addCart({...line, quantity: 3});
  cart.updateAvailability(["v1"], [{id: "v1", stock: 2, price_bdt: 12.35}]);
  assert.equal(cartSubtotal(useShopping.getState().cart), 24.70);
});
