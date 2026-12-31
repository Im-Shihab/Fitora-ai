import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const migration = readFileSync(
  "supabase/migrations/20261231161337_split_catalog_staff_write_policies.sql",
  "utf8",
);

test("staff write policies do not overlap public catalog reads", () => {
  for (const table of ["categories", "products", "images", "variants"]) {
    assert.match(migration, new RegExp(`create policy ${table}_staff_insert[^;]*for insert`, "i"));
    assert.match(migration, new RegExp(`create policy ${table}_staff_update[^;]*for update`, "i"));
    assert.match(migration, new RegExp(`create policy ${table}_staff_delete[^;]*for delete`, "i"));
    assert.doesNotMatch(migration, new RegExp(`create policy ${table}_staff_write`, "i"));
  }
});
