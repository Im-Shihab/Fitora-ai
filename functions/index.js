const { initializeApp } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const { HttpsError, onCall } = require("firebase-functions/v2/https");

initializeApp();

const ADMIN_EMAILS = new Set([
  "fitora.ai@proton.me",
  "mdshihab.cs@gmail.com",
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
  const isGoogleSignIn = auth.token.firebase?.sign_in_provider === "google.com";
  const isAdmin = Boolean(email && ADMIN_EMAILS.has(email) && account.emailVerified && isGoogleSignIn);

  const claims = { ...(account.customClaims ?? {}) };
  for (const key of ["role", "staff", "admin", "superAdmin"]) delete claims[key];
  claims.role = "authenticated";
  if (isAdmin) Object.assign(claims, { staff: true, admin: true, superAdmin: true });
  await getAuth().setCustomUserClaims(auth.uid, claims);

  return { role: "authenticated", staff: isAdmin, admin: isAdmin };
});
