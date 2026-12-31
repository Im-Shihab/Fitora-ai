import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(
  "supabase/migrations/20261231160857_secure_order_status_transitions.sql",
  "utf8",
);

test("order transitions are staff-only and checked against the locked current state", () => {
  assert.match(migration, /not\s+public\.fitora_is_staff\(\)/);
  assert.match(migration, /where id = p_order_id\s+for update/i);
  assert.match(migration, /v_current_status is distinct from p_expected_status/i);
  assert.match(migration, /This order status transition is unavailable/);
  assert.match(migration, /revoke update\(status\) on public\.orders from authenticated/i);
});

test("cancellation restores order-item stock in the status transaction", () => {
  assert.match(migration, /if p_next_status = 'cancelled' then/i);
  assert.match(migration, /set stock = stock \+ v_item\.quantity/);
  assert.ok(migration.indexOf("set stock = stock + v_item.quantity") < migration.indexOf("update public.orders set status"));
});
