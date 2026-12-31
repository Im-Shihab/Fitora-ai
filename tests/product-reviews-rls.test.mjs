import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(
  "supabase/migrations/20270101010000_split_product_reviews_select_policies.sql",
  "utf8",
);
const sqlCode = migration.replace(/--.*$/gm, "");

test("splits product_reviews SELECT into separate anon and authenticated policies", () => {
  assert.match(migration, /drop policy if exists reviews_public_read on public\.product_reviews;/i);
  assert.match(migration, /create policy reviews_anon_read on public\.product_reviews\s+for select to anon\s+using \(is_approved = true\);/i);
  assert.match(migration, /create policy reviews_authenticated_read on public\.product_reviews\s+for select to authenticated/i);
});

test("anon review policy never references profiles or restricted staff helpers", () => {
  const anonBlock = migration.match(/create policy reviews_anon_read[\s\S]*?;/i)?.[0] ?? "";
  assert.ok(anonBlock.length > 0, "Expected reviews_anon_read policy block");
  assert.doesNotMatch(anonBlock, /profiles/i);
  assert.doesNotMatch(anonBlock, /fitora_can_manage_messages/i);
  assert.doesNotMatch(anonBlock, /fitora_current_firebase_uid/i);
  assert.doesNotMatch(sqlCode, /grant\s+select\s+on\s+(public\.)?profiles\s+to\s+anon/i);
  assert.doesNotMatch(sqlCode, /grant\s+execute\s+on\s+function\s+(public\.)?fitora_can_manage_messages/i);
  assert.doesNotMatch(sqlCode, /security\s+definer/i);
});

test("authenticated review policy preserves owner and moderation staff visibility", () => {
  const authBlock = migration.match(/create policy reviews_authenticated_read[\s\S]*?;/i)?.[0] ?? "";
  assert.ok(authBlock.length > 0, "Expected reviews_authenticated_read policy block");
  assert.match(authBlock, /is_approved = true/i);
  assert.match(authBlock, /select id from public\.profiles/i);
  assert.match(authBlock, /fitora_current_firebase_uid\(\)/i);
  assert.match(authBlock, /fitora_can_manage_messages\(\)/i);
});

test("migration does not weaken other policies or modify unrelated tables", () => {
  assert.match(migration, /begin;/i);
  assert.match(migration, /commit;/i);
  assert.match(migration, /notify pgrst, 'reload schema';/i);
  assert.doesNotMatch(migration, /super_admin_emails/i);
  assert.doesNotMatch(migration, /reviews_owner_write|reviews_owner_or_staff_update|reviews_owner_or_staff_delete/i);
  assert.doesNotMatch(migration, /drop table|truncate|delete from/i);
});
