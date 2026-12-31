import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(
  "supabase/migrations/20261231161235_cache_fitora_rls_helpers_and_message_indexes.sql",
  "utf8",
);

test("Firebase claim helpers are stable and invoked through statement-level selects", () => {
  assert.match(migration, /fitora_current_firebase_uid\(\) returns text\s+language plpgsql stable/i);
  assert.match(migration, /fitora_is_staff\(\) returns boolean\s+language plpgsql stable/i);
  assert.match(migration, /\(select public\.fitora_current_firebase_uid\(\)\)/);
  assert.match(migration, /\(select public\.fitora_is_staff\(\)\)/);
});

test("message foreign keys have covering indexes", () => {
  assert.match(migration, /create index if not exists messages_order_id_idx on public\.messages\(order_id\)/i);
  assert.match(migration, /create index if not exists messages_product_id_idx on public\.messages\(product_id\)/i);
});
