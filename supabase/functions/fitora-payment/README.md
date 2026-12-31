# Fitora SSLCOMMERZ payment function

This function starts an SSLCOMMERZ session, validates the provider callback server-side, and only then marks a matching order paid. It intentionally has `verify_jwt=false` because customer auth uses Firebase JWTs; checkout still calls the database RPC with the original bearer token, which verifies the customer before an order is created. IPN and return requests are validated against SSLCOMMERZ before any payment status update.

Set these as **Supabase Edge Function secrets** (never `VITE_` variables and never committed to Git):

- `SSLCOMMERZ_STORE_ID`
- `SSLCOMMERZ_STORE_PASSWORD`
- `SSLCOMMERZ_SANDBOX=true` for test mode, or `false` for live transactions
- `FITORA_PUBLIC_URL=https://fitorawear.vercel.app`

The Supabase Edge runtime provides `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`. Configure the IPN endpoint in the SSLCOMMERZ merchant panel as `https://beiflosfssltjwearwsv.supabase.co/functions/v1/fitora-payment?mode=ipn` after the function is deployed. The frontend checks `?mode=ready`; it hides online payment until the merchant secrets and return URL exist.

Deploy with `supabase functions deploy fitora-payment --no-verify-jwt`. The function validates the Firebase bearer by calling the authenticated SQL RPC; do not enable unauthenticated order creation.
