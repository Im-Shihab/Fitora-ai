import test, { after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";

const server = await createServer({
  server: { middlewareMode: true, hmr: false, ws: false },
  optimizeDeps: { noDiscovery: true, include: [] }, appType: "custom",
});
after(() => server.close());
const { useMessagePreview, unreadCount } = await server.ssrLoadModule("/src/stores/message-preview.ts");
beforeEach(() => useMessagePreview.setState({ messages: [] }));

test("unread counts belong to the recipient and clear when read", () => {
  const { send, markRead } = useMessagePreview.getState();
  assert.equal(send("customer", "Where is my order?"), true);
  assert.equal(send("staff", "We can help."), true);
  assert.equal(unreadCount(useMessagePreview.getState().messages, "staff"), 1);
  assert.equal(unreadCount(useMessagePreview.getState().messages, "customer"), 1);
  markRead("staff");
  assert.equal(unreadCount(useMessagePreview.getState().messages, "staff"), 0);
  assert.equal(unreadCount(useMessagePreview.getState().messages, "customer"), 1);
});
test("empty and oversized messages are rejected", () => {
  const { send } = useMessagePreview.getState();
  assert.equal(send("customer", "   "), false);
  assert.equal(send("customer", "x".repeat(5001)), false);
  assert.equal(useMessagePreview.getState().messages.length, 0);
});
