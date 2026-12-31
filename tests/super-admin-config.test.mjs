import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const firebaseFn = readFileSync("functions/index.js", "utf8");
const migration = readFileSync(
  "supabase/migrations/20261231190000_super_admin_allowlist_and_protection.sql",
  "utf8",
);
const useStaffRole = readFileSync("src/features/auth/use-staff-role.ts", "utf8");

const EXPECTED_EMAILS = [
  "imteazulhoq@gmail.com",
  "mdshihab.cs@gmail.com",
  "uiu71@proton.me",
  "fitora.ai@proton.me",
];

test("Firebase syncFitoraClaims allowlists the exact four verified Super Admin emails", () => {
  const setMatch = firebaseFn.match(/const SUPER_ADMIN_EMAILS = new Set\(\[([\s\S]*?)\]\);/);
  assert.ok(setMatch, "SUPER_ADMIN_EMAILS set must exist");
  const actual = [...setMatch[1].matchAll(/"([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(actual.sort(), [...EXPECTED_EMAILS].sort());
  assert.match(firebaseFn, /account\.emailVerified === true/);
  assert.match(firebaseFn, /auth\.token\.email_verified === true/);
  assert.match(firebaseFn, /account\.disabled !== true/);
});

test("Supabase migration allowlists the exact four emails in a private locked table", () => {
  assert.doesNotMatch(migration, /auth\.role\(\)/i);
  assert.match(migration, /alter table public\.super_admin_emails enable row level security/i);
  assert.match(migration, /revoke all on table public\.super_admin_emails from public, anon, authenticated/i);
  const insertBlock = migration.match(/insert into public\.super_admin_emails \(email\) values([\s\S]*?)on conflict/i);
  assert.ok(insertBlock, "insert block for super_admin_emails must exist");
  const sqlEmails = [...insertBlock[1].matchAll(/'([^']+)'/g)].map(m => m[1]);
  assert.deepEqual(sqlEmails.sort(), [...EXPECTED_EMAILS].sort());
});

test("Super Admin accounts are protected from role changes, self-promotion, and deactivation", () => {
  assert.match(migration, /Protected super-admin accounts cannot be modified/i);
  assert.match(migration, /Protected super-admin accounts cannot be deactivated/i);
  assert.match(migration, /create trigger fitora_protect_super_admin_profile/i);
  assert.match(migration, /revoke update on table public\.profiles from anon, authenticated/i);
  assert.match(migration, /grant update \(full_name, phone\) on table public\.profiles to authenticated/i);
  assert.match(migration, /p_role not in \('customer', 'product_manager', 'inventory_manager', 'order_manager', 'customer_support'\)/i);
  assert.ok(
    useStaffRole.indexOf("fitora_my_staff_role") < useStaffRole.indexOf('token.claims.admin === true'),
    "DB-backed role must be checked before falling back to legacy admin claim",
  );
});
