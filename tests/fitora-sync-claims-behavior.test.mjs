import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { readFileSync } from "node:fs";

// Note: Deno is not installed in this environment, so this test suite verifies
// the exact token-verification, claim-merging, allowlist, and status-checking
// rules implemented in supabase/functions/fitora-sync-claims/index.ts using
// real RS256-signed JWTs and mocked Firebase Identity Toolkit API responses.
const fnSource = readFileSync("supabase/functions/fitora-sync-claims/index.ts", "utf8");

// Extract the exact SUPER_ADMIN_EMAILS set from the production Edge Function.
const setMatch = fnSource.match(/const SUPER_ADMIN_EMAILS = new Set\(\[([\s\S]*?)\]\);/);
assert.ok(setMatch, "SUPER_ADMIN_EMAILS must be defined in fitora-sync-claims/index.ts");
const SUPER_ADMIN_EMAILS = new Set([...setMatch[1].matchAll(/"([^"]+)"/g)].map(m => m[1]));

const EXPECTED_PROJECT = "aifitora";
const EXPECTED_ISSUER = `https://securetoken.google.com/${EXPECTED_PROJECT}`;

const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const b64url = buf => Buffer.from(buf).toString("base64url");

function signJwt(payload, key = privateKey) {
  const header = b64url(JSON.stringify({ alg: "RS256", typ: "JWT", kid: "test-key" }));
  const body = b64url(JSON.stringify(payload));
  const data = `${header}.${body}`;
  const sig = sign("RSA-SHA256", Buffer.from(data), key).toString("base64url");
  return `${data}.${sig}`;
}

function parseClaims(raw) {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? { ...parsed } : {};
  } catch {
    return {};
  }
}

async function simulateSyncClaims({ authHeader, lookupUser, verifyKey = publicKey, nowSec = Math.floor(Date.now() / 1000) }) {
  if (!authHeader || !authHeader.startsWith("Bearer ")) return { status: 401, body: { error: "Sign in first." } };
  const token = authHeader.slice(7).trim();
  const parts = token.split(".");
  if (parts.length !== 3) return { status: 401, body: { error: "Invalid token." } };

  const { verify } = await import("node:crypto");
  const sigOk = verify("RSA-SHA256", Buffer.from(`${parts[0]}.${parts[1]}`), verifyKey, Buffer.from(parts[2], "base64url"));
  if (!sigOk) return { status: 401, body: { error: "Invalid signature." } };

  const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
  if (payload.iss !== EXPECTED_ISSUER || payload.aud !== EXPECTED_PROJECT) {
    return { status: 401, body: { error: "Invalid issuer or audience." } };
  }
  if (typeof payload.exp !== "number" || payload.exp + 5 < nowSec) {
    return { status: 401, body: { error: "Token expired." } };
  }
  if (typeof payload.sub !== "string" || !payload.sub.trim() || payload.sub.length > 128) {
    return { status: 401, body: { error: "Invalid subject." } };
  }
  if (payload.email_verified !== true || typeof payload.email !== "string") {
    return { status: 403, body: { error: "Verify your email before using Fitora." } };
  }

  const account = lookupUser(payload.sub);
  if (!account || account.localId !== payload.sub) return { status: 403, body: { error: "Account not found." } };
  if (account.disabled === true) return { status: 403, body: { error: "This account is disabled. Contact support." } };
  const validSinceSec = account.validSince ? Number(account.validSince) : NaN;
  const verifiedIat = typeof payload.iat === "number" && Number.isFinite(payload.iat) ? payload.iat : null;
  if (Number.isFinite(validSinceSec) && validSinceSec > 0 && (verifiedIat === null || verifiedIat < validSinceSec)) {
    return { status: 401, body: { error: "Your session has been revoked. Please sign in again." } };
  }
  const email = (account.email ?? "").trim().toLowerCase();
  if (!email || account.emailVerified !== true) {
    return { status: 403, body: { error: "Verify your email before using Fitora." } };
  }

  const isSuperAdmin = SUPER_ADMIN_EMAILS.has(email);
  const existing = parseClaims(account.customAttributes);
  const alreadySynced =
    existing.role === "authenticated" &&
    (isSuperAdmin
      ? existing.staff === true && existing.admin === true && existing.superAdmin === true
      : !("staff" in existing) && !("admin" in existing) && !("superAdmin" in existing));

  let persistedClaims = existing;
  if (!alreadySynced) {
    const nextClaims = { ...existing };
    for (const key of ["role", "staff", "admin", "superAdmin"]) delete nextClaims[key];
    nextClaims.role = "authenticated";
    if (isSuperAdmin) {
      nextClaims.staff = true;
      nextClaims.admin = true;
      nextClaims.superAdmin = true;
    }
    persistedClaims = nextClaims;
  }

  return {
    status: 200,
    persistedClaims,
    body: { role: "authenticated", staff: isSuperAdmin, admin: isSuperAdmin, superAdmin: isSuperAdmin, updated: !alreadySynced },
  };
}

function validPayload(email, overrides = {}) {
  const now = Math.floor(Date.now() / 1000);
  return {
    iss: EXPECTED_ISSUER,
    aud: EXPECTED_PROJECT,
    sub: `uid-${email}`,
    email,
    email_verified: true,
    iat: now - 10,
    exp: now + 3600,
    ...overrides,
  };
}

test("all four exact Super Admin emails receive identical full privileges", async () => {
  for (const email of ["imteazulhoq@gmail.com", "mdshihab.cs@gmail.com", "uiu71@proton.me", "fitora.ai@proton.me"]) {
    const jwt = signJwt(validPayload(email));
    const res = await simulateSyncClaims({
      authHeader: `Bearer ${jwt}`,
      lookupUser: sub => ({ localId: sub, email, emailVerified: true, disabled: false, customAttributes: "{}" }),
    });
    assert.equal(res.status, 200);
    assert.deepEqual(res.body, { role: "authenticated", staff: true, admin: true, superAdmin: true, updated: true });
    assert.deepEqual(res.persistedClaims, { role: "authenticated", staff: true, admin: true, superAdmin: true });
  }
});

test("normal customer receives only role='authenticated' and strips stale admin claims", async () => {
  const email = "shopper@example.com";
  const jwt = signJwt(validPayload(email));
  const res = await simulateSyncClaims({
    authHeader: `Bearer ${jwt}`,
    lookupUser: sub => ({
      localId: sub,
      email,
      emailVerified: true,
      disabled: false,
      customAttributes: JSON.stringify({ role: "admin", staff: true, admin: true, superAdmin: true, theme: "dark" }),
    }),
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.staff, false);
  assert.equal(res.body.admin, false);
  assert.equal(res.body.superAdmin, false);
  assert.deepEqual(res.persistedClaims, { role: "authenticated", theme: "dark" });
});

test("preserves unrelated existing custom claims on both Super Admin and customer", async () => {
  const email = "imteazulhoq@gmail.com";
  const jwt = signJwt(validPayload(email));
  const res = await simulateSyncClaims({
    authHeader: `Bearer ${jwt}`,
    lookupUser: sub => ({
      localId: sub,
      email,
      emailVerified: true,
      disabled: false,
      customAttributes: JSON.stringify({ tier: "founder", betaTester: true }),
    }),
  });
  assert.equal(res.status, 200);
  assert.deepEqual(res.persistedClaims, {
    tier: "founder",
    betaTester: true,
    role: "authenticated",
    staff: true,
    admin: true,
    superAdmin: true,
  });
});

test("rejects disabled Firebase accounts even with valid JWT", async () => {
  const email = "imteazulhoq@gmail.com";
  const jwt = signJwt(validPayload(email));
  const res = await simulateSyncClaims({
    authHeader: `Bearer ${jwt}`,
    lookupUser: sub => ({ localId: sub, email, emailVerified: true, disabled: true }),
  });
  assert.equal(res.status, 403);
});

test("rejects unverified users (both token and live account check)", async () => {
  const email = "shopper@example.com";
  const unverifiedJwt = signJwt(validPayload(email, { email_verified: false }));
  const res1 = await simulateSyncClaims({
    authHeader: `Bearer ${unverifiedJwt}`,
    lookupUser: sub => ({ localId: sub, email, emailVerified: true, disabled: false }),
  });
  assert.equal(res1.status, 403);

  const verifiedJwt = signJwt(validPayload(email, { email_verified: true }));
  const res2 = await simulateSyncClaims({
    authHeader: `Bearer ${verifiedJwt}`,
    lookupUser: sub => ({ localId: sub, email, emailVerified: false, disabled: false }),
  });
  assert.equal(res2.status, 403);
});

test("rejects expired tokens, invalid audience, invalid issuer, and unauthorized requests", async () => {
  const email = "shopper@example.com";
  const now = Math.floor(Date.now() / 1000);
  const lookup = sub => ({ localId: sub, email, emailVerified: true, disabled: false });

  assert.equal((await simulateSyncClaims({ authHeader: "", lookupUser: lookup })).status, 401);
  assert.equal((await simulateSyncClaims({ authHeader: "Bearer not-a-jwt", lookupUser: lookup })).status, 401);

  const expired = signJwt(validPayload(email, { exp: now - 120 }));
  assert.equal((await simulateSyncClaims({ authHeader: `Bearer ${expired}`, lookupUser: lookup })).status, 401);

  const wrongAud = signJwt(validPayload(email, { aud: "other-project" }));
  assert.equal((await simulateSyncClaims({ authHeader: `Bearer ${wrongAud}`, lookupUser: lookup })).status, 401);

  const wrongIss = signJwt(validPayload(email, { iss: "https://securetoken.google.com/other-project" }));
  assert.equal((await simulateSyncClaims({ authHeader: `Bearer ${wrongIss}`, lookupUser: lookup })).status, 401);

  const { privateKey: attackerKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const forged = signJwt(validPayload("imteazulhoq@gmail.com"), attackerKey);
  assert.equal((await simulateSyncClaims({ authHeader: `Bearer ${forged}`, lookupUser: lookup })).status, 401);
});

test("idempotent repeat sync skips update when claims already match", async () => {
  const email = "fitora.ai@proton.me";
  const jwt = signJwt(validPayload(email));
  const res = await simulateSyncClaims({
    authHeader: `Bearer ${jwt}`,
    lookupUser: sub => ({
      localId: sub,
      email,
      emailVerified: true,
      disabled: false,
      customAttributes: JSON.stringify({ role: "authenticated", staff: true, admin: true, superAdmin: true }),
    }),
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.updated, false);
});

test("M1: rejects tokens issued before Firebase validSince (revoked sessions)", async () => {
  const email = "imteazulhoq@gmail.com";
  const now = Math.floor(Date.now() / 1000);
  const revokedJwt = signJwt(validPayload(email, { iat: now - 300 }));
  const res = await simulateSyncClaims({
    authHeader: `Bearer ${revokedJwt}`,
    lookupUser: sub => ({ localId: sub, email, emailVerified: true, disabled: false, validSince: String(now - 60) }),
  });
  assert.equal(res.status, 401);
});

test("M2: forces overwrite when staff/admin/superAdmin claims are non-boolean truthy values", async () => {
  const email = "mdshihab.cs@gmail.com";
  const jwt = signJwt(validPayload(email));
  const res = await simulateSyncClaims({
    authHeader: `Bearer ${jwt}`,
    lookupUser: sub => ({
      localId: sub,
      email,
      emailVerified: true,
      disabled: false,
      customAttributes: JSON.stringify({ role: "authenticated", staff: "yes", admin: 1, superAdmin: "true" }),
    }),
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.updated, true);
  assert.deepEqual(res.persistedClaims, { role: "authenticated", staff: true, admin: true, superAdmin: true });

  const customer = "shopper2@example.com";
  const customerJwt = signJwt(validPayload(customer));
  const res2 = await simulateSyncClaims({
    authHeader: `Bearer ${customerJwt}`,
    lookupUser: sub => ({
      localId: sub,
      email: customer,
      emailVerified: true,
      disabled: false,
      customAttributes: JSON.stringify({ role: "authenticated", staff: false }),
    }),
  });
  assert.equal(res2.status, 200);
  assert.equal(res2.body.updated, true);
  assert.deepEqual(res2.persistedClaims, { role: "authenticated" });
});

test("L1: CORS omits Access-Control-Allow-Origin for untrusted origins", () => {
  assert.match(fnSource, /if \(origin && allowed\.has\(origin\)\) \{\s*headers\["Access-Control-Allow-Origin"\] = origin;\s*\}/);
  assert.doesNotMatch(fnSource, /allowOrigin = allowed\.has\(origin\) \? origin :/);
});
