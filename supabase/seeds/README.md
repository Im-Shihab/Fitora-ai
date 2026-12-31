# Supplied Taaga product import

`taaga-products.sql` imports the 30 product rows, seven categories, source URLs, main image URLs, prices, and structured attributes from `src/features/catalog/data/taaga-products.json`.

Only the five listed product size sets are imported as sizes. The source has no inventory data, so every imported variant starts with `stock = 0` and `stock_confirmed = false`. Staff must set real size/stock values before checkout can accept an item. Do not treat the source price snapshot as guaranteed current pricing.

The seed deletes only known previous demo-product slugs, keeps unrelated catalog records, and preserves order-item snapshots. It is intended for a reviewed local/test database first. Re-running it resets imported Taaga variant stock to unconfirmed.
