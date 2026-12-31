# Taaga demo catalog

The SQLite file contains the imported public product metadata, image paths, source URLs and attributes. The storefront's local demo catalog uses the matching JSON and files in `public/taaga-demo`.

The PostgreSQL seed is intended for a Fitora database with the catalog tables already installed. It adds priced records without replacing existing rows. The unpriced record remains in SQLite. Deploy the matching static image files with the website, since the seed references their public paths.

Stock quantities and sizes where the source did not publish sizes are simulated for the demo. Prices are snapshots and may change at the source.

The connected Supabase project had no catalog tables when this import was prepared. The PostgreSQL seed has not been applied there.
