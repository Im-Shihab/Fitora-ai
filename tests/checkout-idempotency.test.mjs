import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(
  "supabase/migrations/20261231160912_idempotent_cod_checkout.sql",
  "utf8",
);

test("checkout retries are serialized and return the existing customer order", () => {
  assert.match(migration, /unique index if not exists orders_user_client_request_id_uidx/i);
  assert.match(migration, /pg_advisory_xact_lock/);
  assert.match(migration, /where user_id = v_user_id and client_request_id = p_request_id/);
  assert.match(migration, /if found then return v_order_id/);
});

test("customers can only invoke the idempotent COD wrapper", () => {
  assert.match(migration, /revoke all on function public\.fitora_create_cod_order\(jsonb, text, jsonb\) from public, anon, authenticated/i);
  assert.match(migration, /grant execute on function public\.fitora_create_cod_order_once\(uuid, jsonb, text, jsonb\) to authenticated/i);
});
