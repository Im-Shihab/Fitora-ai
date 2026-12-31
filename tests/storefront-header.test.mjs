import test, { after } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { createServer } from "vite";

const server = await createServer({
  server: { middlewareMode: true, hmr: false, ws: false },
  optimizeDeps: { noDiscovery: true, include: [] }, appType: "custom",
});
after(() => server.close());
const { StorefrontHeader } = await server.ssrLoadModule("/src/components/storefront-header.tsx");

test("storefront header renders with a standard router", () => {
  const html = renderToString(createElement(MemoryRouter, { initialEntries: ["/fitora"] },
    createElement(StorefrontHeader)));
  assert.match(html, /role="search"/);
  assert.match(html, /action="\/fitora\/shop"/);
});
