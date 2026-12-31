# Fitora Firebase Claim Sync Edge Function (`fitora-sync-claims`)

Keeps Firebase Authentication on the **Spark (free) plan** while giving Supabase third-party Firebase Auth the required `role: "authenticated"` claim (and trusted Super Admin claims for the exact four allowlisted emails).

## Security model
- Deployed with `--no-verify-jwt` because brand-new Firebase users do **not** yet have `role: "authenticated"` in their token.
- Verifies the Firebase ID token cryptographically against Google's public JWKS (`RS256`, `issuer: https://securetoken.google.com/aifitora`, `audience: aifitora`, `exp`, `sub`, `email_verified === true`).
- Completely ignores any request body (never trusts client-supplied UID, email, or role).
- Looks up the live account via Google Identity Toolkit `accounts:lookup`, rejecting disabled, missing, or unverified accounts.
- Preserves unrelated existing custom claims while resetting `role`, `staff`, `admin`, and `superAdmin` authoritatively.
- Enforces the exact four-email Super Admin allowlist matching `public.super_admin_emails`:
  - `imteazulhoq@gmail.com`
  - `mdshihab.cs@gmail.com`
  - `uiu71@proton.me`
  - `fitora.ai@proton.me`
- Skips `accounts:update` when claims already match, and applies a per-UID rate limit (`10/min`).

## Required Supabase Edge Function Secret (never commit, never prefix with `VITE_`)
- `FIREBASE_SERVICE_ACCOUNT_JSON` — Full JSON content of a Firebase Admin service account key for project **`aifitora`**.
- *(Optional)* `FITORA_PUBLIC_URL` — defaults to `https://fitorawear.vercel.app`.

Set the secret directly in the Supabase Dashboard (`Project Settings → Edge Functions → Secrets`) or via CLI:
```bash
supabase secrets set FIREBASE_SERVICE_ACCOUNT_JSON='<paste-json>' --project-ref beiflosfssltjwearwsv
```

## Deploy command
```bash
supabase functions deploy fitora-sync-claims --no-verify-jwt --project-ref beiflosfssltjwearwsv
```
