import { createRemoteJWKSet, importPKCS8, jwtVerify, SignJWT } from "npm:jose@5.9.6";

const EXPECTED_PROJECT_ID = "aifitora";
const FIREBASE_ISSUER = `https://securetoken.google.com/${EXPECTED_PROJECT_ID}`;
const FIREBASE_JWKS = createRemoteJWKSet(
  new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"),
);
const OAUTH_TOKEN_URL = "https://oauth2.googleapis.com/token";
const IDENTITY_TOOLKIT_BASE = `https://identitytoolkit.googleapis.com/v1/projects/${EXPECTED_PROJECT_ID}`;
const IDENTITY_TOOLKIT_SCOPE = "https://www.googleapis.com/auth/identitytoolkit";
const MAX_CUSTOM_ATTRIBUTES_BYTES = 1000;

// Exact allowlist of authorized Fitora Super Administrators.
// Matches public.super_admin_emails in Postgres and functions/index.js.
// Never grant superAdmin privileges to any email outside this set.
const SUPER_ADMIN_EMAILS = new Set([
  "imteazulhoq@gmail.com",
  "mdshihab.cs@gmail.com",
  "uiu71@proton.me",
  "fitora.ai@proton.me",
]);

type ServiceAccount = {
  project_id: string;
  client_email: string;
  private_key: string;
};

type FirebaseUserRecord = {
  localId?: string;
  email?: string;
  emailVerified?: boolean;
  disabled?: boolean;
  validSince?: string;
  customAttributes?: string;
};

type CachedToken = { token: string; expiresAtMs: number };
let cachedAdminToken: CachedToken | null = null;

// Best-effort per-isolate sliding-window rate limit (10 requests/min/UID).
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 10;
const requestWindows = new Map<string, number[]>();

function isRateLimited(uid: string): boolean {
  const now = Date.now();
  const recent = (requestWindows.get(uid) ?? []).filter(ts => now - ts < RATE_LIMIT_WINDOW_MS);
  if (recent.length >= RATE_LIMIT_MAX_REQUESTS) {
    requestWindows.set(uid, recent);
    return true;
  }
  recent.push(now);
  requestWindows.set(uid, recent);
  if (requestWindows.size > 500) {
    for (const [key, timestamps] of requestWindows.entries()) {
      if (!timestamps.some(ts => now - ts < RATE_LIMIT_WINDOW_MS)) requestWindows.delete(key);
    }
  }
  return false;
}

function allowedOrigins(): Set<string> {
  const origins = new Set<string>([
    "https://fitorawear.vercel.app",
    "http://localhost:5173",
    "http://127.0.0.1:5173",
  ]);
  const configured = Deno.env.get("FITORA_PUBLIC_URL")?.trim();
  if (configured) {
    try {
      origins.add(new URL(configured).origin);
    } catch {
      // Ignore malformed env value and keep defaults.
    }
  }
  return origins;
}

function corsHeadersFor(request: Request): Record<string, string> {
  const origin = request.headers.get("origin") ?? "";
  const allowed = allowedOrigins();
  const headers: Record<string, string> = {
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  };
  // Omit Access-Control-Allow-Origin entirely for untrusted origins.
  if (origin && allowed.has(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
  }
  return headers;
}

function jsonResponse(request: Request, status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: corsHeadersFor(request) });
}

function loadServiceAccount(): ServiceAccount {
  const raw = Deno.env.get("FIREBASE_SERVICE_ACCOUNT_JSON")?.trim();
  if (!raw) throw new Error("Claim sync service is not configured.");
  let parsed: Partial<ServiceAccount>;
  try {
    parsed = JSON.parse(raw) as Partial<ServiceAccount>;
  } catch {
    throw new Error("Claim sync service configuration is invalid.");
  }
  if (!parsed.client_email || !parsed.private_key || !parsed.project_id) {
    throw new Error("Claim sync service configuration is incomplete.");
  }
  if (parsed.project_id !== EXPECTED_PROJECT_ID) {
    throw new Error("Claim sync service project mismatch.");
  }
  return {
    project_id: parsed.project_id,
    client_email: parsed.client_email,
    // Handle escaped newlines if secret was pasted as a single-line JSON string.
    private_key: parsed.private_key.replaceAll("\\n", "\n"),
  };
}

async function getGoogleAdminAccessToken(): Promise<string> {
  const now = Date.now();
  if (cachedAdminToken && cachedAdminToken.expiresAtMs - 60_000 > now) {
    return cachedAdminToken.token;
  }
  const sa = loadServiceAccount();
  const key = await importPKCS8(sa.private_key, "RS256");
  const nowSec = Math.floor(now / 1000);
  const assertion = await new SignJWT({ scope: IDENTITY_TOOLKIT_SCOPE })
    .setProtectedHeader({ alg: "RS256", typ: "JWT" })
    .setIssuer(sa.client_email)
    .setSubject(sa.client_email)
    .setAudience(OAUTH_TOKEN_URL)
    .setIssuedAt(nowSec)
    .setExpirationTime(nowSec + 3600)
    .sign(key);

  const response = await fetch(OAUTH_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    throw new Error("Could not authenticate with Firebase Admin API.");
  }
  const data = await response.json() as { access_token?: string; expires_in?: number };
  if (!data.access_token) {
    throw new Error("Firebase Admin API did not return an access token.");
  }
  cachedAdminToken = {
    token: data.access_token,
    expiresAtMs: now + (data.expires_in ?? 3600) * 1000,
  };
  return data.access_token;
}

async function lookupFirebaseUser(uid: string, accessToken: string): Promise<FirebaseUserRecord | null> {
  const response = await fetch(`${IDENTITY_TOOLKIT_BASE}/accounts:lookup`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ localId: [uid] }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    throw new Error("Could not verify account status with Firebase.");
  }
  const data = await response.json() as { users?: FirebaseUserRecord[] };
  return data.users?.[0] ?? null;
}

async function updateFirebaseCustomClaims(uid: string, claims: Record<string, unknown>, accessToken: string): Promise<void> {
  const serialized = JSON.stringify(claims);
  if (new TextEncoder().encode(serialized).byteLength > MAX_CUSTOM_ATTRIBUTES_BYTES) {
    throw new Error("Custom claims payload exceeds Firebase limit.");
  }
  const response = await fetch(`${IDENTITY_TOOLKIT_BASE}/accounts:update`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ localId: uid, customAttributes: serialized }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) {
    throw new Error("Could not update Firebase custom claims.");
  }
}

function parseExistingClaims(raw?: string): Record<string, unknown> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? { ...(parsed as Record<string, unknown>) }
      : {};
  } catch {
    return {};
  }
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeadersFor(request) });
  }
  if (request.method !== "POST") {
    return jsonResponse(request, 405, { error: "Method not allowed." });
  }

  const authHeader = request.headers.get("authorization") ?? "";
  if (!authHeader.startsWith("Bearer ")) {
    return jsonResponse(request, 401, { error: "Sign in first." });
  }
  const idToken = authHeader.slice(7).trim();
  if (!idToken) {
    return jsonResponse(request, 401, { error: "Sign in first." });
  }

  // 1. Cryptographically verify Firebase ID token against Google's public JWKS.
  // Never trust UID, email, or role submitted in the request body.
  let verifiedSub: string;
  let verifiedIat: number | null;
  let tokenEmailVerified: boolean;
  try {
    const { payload } = await jwtVerify(idToken, FIREBASE_JWKS, {
      algorithms: ["RS256"],
      issuer: FIREBASE_ISSUER,
      audience: EXPECTED_PROJECT_ID,
      clockTolerance: 5,
    });
    const sub = typeof payload.sub === "string" ? payload.sub.trim() : "";
    if (!sub || sub.length > 128) {
      return jsonResponse(request, 401, { error: "Invalid Firebase subject." });
    }
    if (payload.email_verified !== true || typeof payload.email !== "string") {
      return jsonResponse(request, 403, { error: "Verify your email before using Fitora." });
    }
    verifiedSub = sub;
    verifiedIat = typeof payload.iat === "number" && Number.isFinite(payload.iat) ? payload.iat : null;
    tokenEmailVerified = true;
  } catch {
    return jsonResponse(request, 401, { error: "Your sign-in session is invalid or expired. Please sign in again." });
  }

  // 2. Per-UID rate limit to prevent claim synchronization abuse.
  if (isRateLimited(verifiedSub)) {
    return jsonResponse(request, 429, { error: "Too many sync requests. Please wait a moment and try again." });
  }

  try {
    // 3. Verify live account status directly from Firebase Admin API.
    const adminToken = await getGoogleAdminAccessToken();
    const account = await lookupFirebaseUser(verifiedSub, adminToken);
    if (!account || account.localId !== verifiedSub) {
      return jsonResponse(request, 403, { error: "Account not found." });
    }
    if (account.disabled === true) {
      return jsonResponse(request, 403, { error: "This account is disabled. Contact support." });
    }
    // Reject ID tokens minted before Firebase revoked the user's refresh tokens.
    const validSinceSec = account.validSince ? Number(account.validSince) : NaN;
    if (Number.isFinite(validSinceSec) && validSinceSec > 0 && (verifiedIat === null || verifiedIat < validSinceSec)) {
      return jsonResponse(request, 401, { error: "Your session has been revoked. Please sign in again." });
    }
    const email = account.email?.trim().toLowerCase() ?? "";
    if (!email || account.emailVerified !== true || !tokenEmailVerified) {
      return jsonResponse(request, 403, { error: "Verify your email before using Fitora." });
    }

    // 4. Compute authoritative claims while preserving unrelated custom claims.
    const isSuperAdmin = SUPER_ADMIN_EMAILS.has(email);
    const existing = parseExistingClaims(account.customAttributes);
    const alreadySynced =
      existing.role === "authenticated" &&
      (isSuperAdmin
        ? existing.staff === true && existing.admin === true && existing.superAdmin === true
        : !("staff" in existing) && !("admin" in existing) && !("superAdmin" in existing));

    if (!alreadySynced) {
      const nextClaims: Record<string, unknown> = { ...existing };
      for (const key of ["role", "staff", "admin", "superAdmin"]) delete nextClaims[key];
      nextClaims.role = "authenticated";
      if (isSuperAdmin) {
        nextClaims.staff = true;
        nextClaims.admin = true;
        nextClaims.superAdmin = true;
      }
      await updateFirebaseCustomClaims(verifiedSub, nextClaims, adminToken);
    }

    return jsonResponse(request, 200, {
      role: "authenticated",
      staff: isSuperAdmin,
      admin: isSuperAdmin,
      superAdmin: isSuperAdmin,
      updated: !alreadySynced,
    });
  } catch (error) {
    // Never leak service account details or internal stack traces.
    const message = error instanceof Error ? error.message : "Could not synchronize account permissions.";
    const safeMessage =
      message.startsWith("Claim sync service")
        ? "Account sync service is not configured yet. Please contact the administrator."
        : "Could not synchronize account permissions. Please try again shortly.";
    return jsonResponse(request, 503, { error: safeMessage });
  }
});
