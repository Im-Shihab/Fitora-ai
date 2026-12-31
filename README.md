# Fitora

Fitora is a mobile-first fashion storefront prototype for a university course in Bangladesh. Prices are displayed in BDT.

## Headline feature — 3D try-on

The product page includes a **Try on** section with height, weight and skin-tone inputs. It passes these values, the product ID and selected color to a lazy-loaded placeholder. The placeholder currently reports that try-on is unavailable. Body fitting and rendering are reserved for the teammate’s viewer.

Separately, products with a GLB storage path offer a lazy-loaded 3D product viewer with rotation and zoom. It falls back to the image gallery on failure. This viewer displays the product, not a fitted body.

## Working features

- Responsive storefront shell, home, categories, catalog and product pages.
- URL-based catalog filters, sorting and pagination.
- Device-local cart and wishlist, quantity limits, and stock/price refresh when Supabase is configured.
- Rule-based For You suggestions from saved styles, recent views and available order data. Review count is the popularity fallback.
- Light and dark design tokens, reusable UI components and a styleguide.
- Firebase email/password and Google sign-in with verification, password reset, persisted sessions and account-profile name editing.
- Supabase-backed catalog and admin product/category/inventory screens, subject to a compatible database. Admin screens include image upload and order-status editing.

## Data and service limits

The product catalog uses the 30 records from the supplied Taaga database pack, organized into its seven supplied categories. Product prices, descriptions, SKUs, source links, images, and provided attributes are retained. The pack contains size data for five products and no stock quantities; imported stock is marked unconfirmed and cannot be ordered until staff enters real inventory.

Development falls back to this imported catalog if the configured Supabase schema is unavailable. Local product edits and demo orders stay in this browser. The secure Supabase migration and trusted Firebase claims function are source code only and have not been applied/deployed. Live order, inventory, and messaging database flows need those backend steps. Online payment processing is not implemented.

## Tech stack

React, TypeScript, Vite, Tailwind CSS, Radix-based shadcn-style components, React Router, TanStack Query, Zustand, React Hook Form, Zod, Supabase JS, React Three Fiber and Three.js.

## Local setup

1. Install Node.js 22.12 or newer and npm.
2. Run `npm ci` from the project root.
3. Copy `.env.example` to `.env.local`. On Windows use `Copy-Item .env.example .env.local`.
4. Fill the Firebase web-app values, enable Email/Password and Google in Firebase Authentication, and add the deployed host and `localhost` to Firebase Authentication's authorized domains.
5. For catalog data, enter the URL and publishable key of a compatible Supabase project. Review and validate the migration in `supabase/migrations` before applying it, then seed with `supabase/seeds/taaga-products.sql`.
6. Run `npm run dev` and open the URL printed by Vite.
7. Visit `/fitora`, `/fitora/signup`, `/fitora/login`, `/fitora/forgot-password`, or `/styleguide`.

Run `npm run typecheck`, `npm test` and `npm run build` to check the frontend. `npm run preview` serves the built app locally.

## Environment variables

| Variable | Purpose |
| --- | --- |
| `VITE_SUPABASE_URL` | Supabase project URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Project publishable key |
| `VITE_SUPABASE_PRODUCT_IMAGE_BUCKET` | Product asset bucket, defaults to `product-images` |
| `VITE_FIREBASE_API_KEY` | Firebase web app API key (public client configuration) |
| `VITE_FIREBASE_AUTH_DOMAIN` | Firebase Authentication domain |
| `VITE_FIREBASE_PROJECT_ID` | Firebase project ID |
| `VITE_FIREBASE_STORAGE_BUCKET` | Firebase Storage bucket |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Firebase sender ID |
| `VITE_FIREBASE_APP_ID` | Firebase web app ID |
| `VITE_FIREBASE_MEASUREMENT_ID` | Optional Firebase measurement ID |
| `VITE_FIREBASE_FUNCTIONS_REGION` | Firebase callable region; defaults to `us-central1` |

The `VITE_FIREBASE_*` values are compiled into the browser bundle. Firebase API keys identify the web app; protect data with Firebase and Supabase security rules. The callable in `functions/index.js` assigns trusted Firebase claims used by Supabase RLS; deploy it before enabling live staff/data flows.

These values are read at build time. The project has no payment or AI provider integration.

## Vercel deployment checklist

- [ ] Import the repository and select the Vite preset.
- [ ] Set the build command to `npm run build` and output directory to `dist`.
- [ ] Set the required Firebase and Supabase variables for the intended Preview and Production environments. Redeploy after changes.
- [ ] Configure SPA deep links using the Vercel rewrite below.
- [ ] Run the build and tests, then open and refresh a nested product route in a preview deployment.
- [ ] Verify the imported catalog against a compatible test database. Configure the Firebase callable and Supabase migration before enabling live checkout, messaging, or admin writes.

Example `vercel.json` for client-side routes

~~~json
{
  "rewrites": [
    { "source": "/(.*)", "destination": "/index.html" }
  ]
}
~~~

See [Vite on Vercel](https://vercel.com/docs/frameworks/frontend/vite) and [Vercel environments](https://vercel.com/docs/deployments/environments).

## Database backup plan

For a future database environment, assign an owner to review backup completion daily. Paid Supabase plans provide daily backups with plan-dependent retention. For a free project, schedule regular logical exports using the Supabase CLI and retain a separate copy. Keep weekly snapshots for four weeks as a proposed course-project schedule, subject to course data-retention requirements.

Back up Storage objects separately because database backups contain their metadata only. Test a restore in a disposable environment monthly and record the date, result and any missing assets. Review the schedule before major data changes. No automated backup job has been configured in this repository.

See [Supabase database backups](https://supabase.com/docs/guides/platform/backups).

## Tests

`npm test` runs the frontend unit tests, including cart totals and stock updates. The SQL order-creation test in `tests/sql/order-creation.sql` is separate. It requires a disposable local database with the draft checkout schema and an existing local profile.

~~~sh
psql -v test_customer_id=LOCAL_PROFILE_UUID -f tests/sql/order-creation.sql
~~~

The SQL test rolls back its fixtures. It has not been executed in this workspace. Route-protection tests are absent because protected routes are not implemented.

## Folder structure

~~~text
src/
  app/                  Routes and providers
  components/           Shared UI and storefront shell
  features/             Catalog, cart, checkout, discovery, admin,
                        account, messages, orders, viewers and styleguide
  layouts/              Storefront and admin layouts
  lib/                  Supabase client, types and utilities
  stores/               Local Zustand state
  styles/               Design tokens and shell styles
supabase/drafts/        Database drafts
tests/                  Unit tests and SQL test script
~~~

## Team roles

Suggested responsibilities for the course team

- **Frontend** — storefront, responsive UI and accessibility.
- **Backend and data** — database schema, account and order integrations.
- **3D try-on** — body-fitting viewer and integration with the placeholder props.
- **QA and deployment** — tests, preview deployments and backup verification.
