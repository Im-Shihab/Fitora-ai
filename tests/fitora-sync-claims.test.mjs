import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const fnCode = readFileSync("supabase/functions/fitora-sync-claims/index.ts", "utf8");
const clientSync = readFileSync("src/features/auth/sync-claims.ts", "utf8");
const sqlMigration = readFileSync(
  "supabase/migrations/20261231190000_super_admin_allowlist_and_protection.sql",
  "utf8",
);

const EXPECTED_SUPER_ADMINS = [
  "imteazulhoq@gmail.com",
  "mdshihab.cs@gmail.com",
  "uiu71@proton.me",
  "fitora.ai@proton.me",
];

test("fitora-sync-claims cryptographically verifies Firebase ID token and project claims", () => {
  assert.match(fnCode, /createRemoteJWKSet/);
  assert.match(fnCode, /securetoken@system\.gserviceaccount\.com/);
  assert.match(fnCode, /algorithms:\s*\["RS256"\]/);
  assert.match(fnCode, /issuer:\s*FIREBASE_ISSUER/);
  assert.match(fnCode, /audience:\s*EXPECTED_PROJECT_ID/);
  assert.match(fnCode, /EXPECTED_PROJECT_ID\s*=\s*"aifitora"/);
  assert.match(fnCode, /payload\.email_verified !== true/);
  assert.match(fnCode, /clockTolerance/);
  // Never reads request.json() so client-supplied UID/email/role cannot be trusted
  assert.doesNotMatch(fnCode, /request\.json\(/);
});

test("fitora-sync-claims enforces exact four Super Admin emails matching Postgres allowlist", () => {
  const setMatch = fnCode.match(/const SUPER_ADMIN_EMAILS = new Set\(\[([\s\S]*?)\]\);/);
  assert.ok(setMatch, "SUPER_ADMIN_EMAILS set must exist");
  const fnEmails = [...setMatch[1].matchAll(/"([^"]+)"/g)].map(m => m[1]).sort();
  assert.deepEqual(fnEmails, [...EXPECTED_SUPER_ADMINS].sort());

  const sqlMatch = sqlMigration.match(/insert into public\.super_admin_emails \(email\) values([\s\S]*?)on conflict/i);
  assert.ok(sqlMatch, "super_admin_emails insert block must exist");
  const sqlEmails = [...sqlMatch[1].matchAll(/'([^']+)'/g)].map(m => m[1]).sort();
  assert.deepEqual(sqlEmails, [...EXPECTED_SUPER_ADMINS].sort());
});

test("fitora-sync-claims checks live Firebase account status, preserves unrelated claims, and rate-limits", () => {
  assert.match(fnCode, /accounts:lookup/);
  assert.match(fnCode, /account\.disabled === true/);
  assert.match(fnCode, /validSince/);
  assert.match(fnCode, /verifiedIat < validSinceSec/);
  assert.match(fnCode, /existing\.staff === true && existing\.admin === true && existing\.superAdmin === true/);
  assert.match(fnCode, /account\.emailVerified !== true/);
  assert.match(fnCode, /const nextClaims: Record<string, unknown> = \{ \.\.\.existing \};/);
  assert.match(fnCode, /for \(const key of \["role", "staff", "admin", "superAdmin"\]\) delete nextClaims\[key\];/);
  assert.match(fnCode, /alreadySynced/);
  assert.match(fnCode, /isRateLimited/);
  assert.match(fnCode, /MAX_CUSTOM_ATTRIBUTES_BYTES = 1000/);
  assert.match(fnCode, /parsed\.project_id !== EXPECTED_PROJECT_ID/);
  // Never logs or returns the service account JSON or private key
  assert.doesNotMatch(fnCode, /console\.log.*private_key|console\.log.*FIREBASE_SERVICE_ACCOUNT/i);
});

test("frontend sync-claims.ts invokes Edge Function securely and refreshes token before fitora_ensure_profile", () => {
  assert.match(clientSync, /supabase\.functions\.invoke<ClaimResult>\("fitora-sync-claims"/);
  assert.match(clientSync, /Authorization: `Bearer \$\{idToken\}`/);
  assert.match(clientSync, /body: \{\}/);
  assert.ok(
    clientSync.indexOf("user.getIdToken(true)") < clientSync.indexOf('rpc("fitora_ensure_profile")'),
    "Token must be refreshed before calling fitora_ensure_profile",
  );
  assert.doesNotMatch(clientSync, /FIREBASE_SERVICE_ACCOUNT/);
  assert.doesNotMatch(clientSync, /httpsCallable/);
});
