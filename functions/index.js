const { initializeApp } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const { HttpsError, onCall } = require("firebase-functions/v2/https");

initializeApp();

// Exact allowlist of authorized Fitora Super Administrators.
// Never grant superAdmin privileges to any email outside this set.
const SUPER_ADMIN_EMAILS = new Set([
  "imteazulhoq@gmail.com",
  "mdshihab.cs@gmail.com",
  "uiu71@proton.me",
  "fitora.ai@proton.me",
]);

exports.syncFitoraClaims = onCall(async (request) => {
  const auth = request.auth;
  if (!auth?.uid) throw new HttpsError("unauthenticated", "Sign in first.");
  if (auth.token.email_verified !== true || typeof auth.token.email !== "string") {
    throw new HttpsError("failed-precondition", "Verify your email before using Fitora.");
  }

  // Never accept a UID, email, or role from the callable payload.
  const account = await getAuth().getUser(auth.uid);
  const email = account.email?.trim().toLowerCase();
  const isSuperAdmin = Boolean(
    email &&
    SUPER_ADMIN_EMAILS.has(email) &&
    account.emailVerified === true &&
    auth.token.email_verified === true &&
    account.disabled !== true,
  );

  const claims = { ...(account.customClaims ?? {}) };
  for (const key of ["role", "staff", "admin", "superAdmin"]) delete claims[key];
  claims.role = "authenticated";
  if (isSuperAdmin) {
    Object.assign(claims, { staff: true, admin: true, superAdmin: true });
  }
  await getAuth().setCustomUserClaims(auth.uid, claims);

  return { role: "authenticated", staff: isSuperAdmin, admin: isSuperAdmin, superAdmin: isSuperAdmin };
});
