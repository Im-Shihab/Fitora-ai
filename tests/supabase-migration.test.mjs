import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(
  "supabase/migrations/20261231150000_harden_fitora_rls_and_message_order_context.sql",
  "utf8",
);

test("message order context is tied to the message customer's own order", () => {
  assert.match(migration, /o\.user_id\s*=\s*messages\.user_id/);
  assert.doesNotMatch(migration, /o\.user_id\s*=\s*o\.user_id/);
});

test("all customer ownership policies use a statement-level JWT/profile lookup", () => {
  const expectedPolicies = [
    "addresses_owner_all", "cart_owner_all", "profile_insert_own", "profile_read_own",
    "profile_update_own", "wishlist_owner_all", "orders_owner_or_staff_read",
    "order_items_owner_or_staff_read", "reviews_owner_write", "reviews_owner_edit",
    "reviews_owner_delete", "views_owner_all", "messages_customer_read", "messages_sender_insert",
  ];
  for (const policy of expectedPolicies) assert.match(migration, new RegExp(`create policy ${policy}\\b`));
  assert.doesNotMatch(migration, /firebase_uid\s*=\s*auth\.jwt\(\)/);
  assert.doesNotMatch(migration, /\bor\s+public\.fitora_is_staff\(\)/);
});
