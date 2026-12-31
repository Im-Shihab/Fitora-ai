# Supabase

This directory holds the local configuration for your Supabase project, along with the migrations, functions, and seed data you add over time. Commit it to version control, but leave out local CLI state such as `.temp/` and any file with secrets, like `functions/.env`.

Run `supabase --help` to see what the CLI can do, or read the [local development guide](https://supabase.com/docs/guides/local-development).

[Supabase](https://supabase.com) is an open source Postgres development platform.

## Fitora local security migration

`migrations/20261231115818_secure_fitora_core.sql` is a local candidate migration. It creates the Firebase UID mapping, applies row-level security, adds role-checked product/order/message access, and provides an atomic server-calculated cash-on-delivery RPC. It has not been applied to a Supabase project or executed against PostgreSQL in this workspace. Validate it against a local Supabase database before any remote deployment.

The web client expects Firebase ID tokens to carry `role: "authenticated"`. `functions/index.js` is the trusted Firebase callable that assigns that claim and admin claims for the two configured accounts. It has not been deployed. Until the callable and migration are configured in their respective projects, live order/profile/messaging database flows will not work.

Online payments are not implemented. The order RPC accepts only cash on delivery and ignores client-supplied prices and shipping fees.
