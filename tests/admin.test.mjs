import test, { after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";

const server = await createServer({
  server: { middlewareMode: true, hmr: false, ws: false },
  optimizeDeps: { noDiscovery: true, include: [] }, appType: "custom",
});
after(() => server.close());
const { nextOrderStatuses, slugify } = await server.ssrLoadModule("/src/features/admin/admin-data.ts");

test("fulfillment advances in order and terminal states have no next step", () => {
  assert.deepEqual(nextOrderStatuses("pending"), ["confirmed", "cancelled"]);
  assert.deepEqual(nextOrderStatuses("shipped"), ["delivered"]);
  assert.deepEqual(nextOrderStatuses("delivered"), []);
  assert.deepEqual(nextOrderStatuses("cancelled"), []);
  assert.deepEqual(nextOrderStatuses("unknown"), []);
});
test("slugs normalize spaces and punctuation", () => {
  assert.equal(slugify("  Linen & Cotton Shirt! "), "linen-cotton-shirt");
});
