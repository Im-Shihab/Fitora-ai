# Fitora database draft

These files are **not ready for deployment**. Access-control policies and role protection are missing. The SQL is intentionally outside the Supabase migrations directory.

## Files

- `001_schema.sql` describes the fourteen requested tables, relationships, data constraints and indexes.
- The former `002_sample_catalog.sql` (twenty fictional products) was removed. The supplied Taaga dataset is maintained in `src/features/catalog/data/taaga-products.json` and imported by `supabase/seeds/taaga-products.sql`.
- `003_checkout_draft.sql` adds illustrative delivery rates, payment fields and a cash-on-delivery order transaction draft. It does not implement online payment processing.
- `004_category_archive.sql` adds category archive state. Existing products retain their category when it is archived.
- `005_message_read_receipts.sql` adds a shared recipient read timestamp for unread counts.
- `006_product_model_path.sql` adds an optional GLB storage path to products.
- `src/lib/database.types.ts` contains TypeScript definitions derived from the draft by hand.

## Model decisions

- Profiles use the Auth user ID. Staff roles are stored separately from profile details.
- Each product has one category, multiple images and multiple size/color variants.
- Cart entries refer to variants. Wishlist entries refer to products.
- Orders retain shipping and item snapshots. Deleting a profile with orders is restricted.
- Reviews are limited to one per customer per product. Views are individual events.
- Messages belong to a customer conversation through `user_id` and record an optional sender.
- Imported product image URLs remain external source URLs; no image files are bundled or mirrored by the import.
- The checkout draft locks and checks variants, calculates prices and delivery from database rows, decrements stock, and writes order snapshots in one transaction. Its caller-supplied customer ID is part of the draft interface.

## Type definitions

After the schema is finalized in a local Supabase database, regenerate the types with the documented CLI command and compare the result.

```sh
npx supabase gen types typescript --local --schema public > src/lib/database.types.ts
```

The draft has not been executed against PostgreSQL or Supabase.
