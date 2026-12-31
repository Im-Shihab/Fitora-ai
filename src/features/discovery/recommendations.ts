import type { CatalogProduct } from "@/features/catalog/catalog-data";

export type Preference = { productId: string; color?: string; source: "wishlist" | "view" | "order"; price?: number | null };
export type Recommendation = { product: CatalogProduct; reason: string; score: number };
const weights = { wishlist: 3, order: 2, view: 1 };
const normalize = (value: string) => value.trim().toLowerCase();
function priceOf(product: CatalogProduct) {
  return product.product_variants.length ? Math.min(...product.product_variants.map(v => v.price_bdt)) : null;
}

export function recommend(products: CatalogProduct[], preferences: Preference[]): Recommendation[] {
  const byId = new Map(products.map(product => [product.id, product]));
  const signals = preferences.flatMap(pref => {
    const product = byId.get(pref.productId);
    return product ? [{ ...pref, product, weight: weights[pref.source] }] : [];
  });
  const excluded = new Set(preferences.filter(p => p.source === "wishlist" || p.source === "order").map(p => p.productId));
  return products.filter(product => !excluded.has(product.id)).map(product => {
    let score = 0;
    let strongest = 0;
    let reason = "";
    const price = priceOf(product);
    for (const signal of signals) {
      if (signal.productId === product.id) continue;
      const category = product.categories && product.categories.id === signal.product.categories?.id;
      const preferredColors = signal.color ? [signal.color] : signal.product.product_variants.map(v => v.color);
      const color = product.product_variants.some(v => preferredColors.some(c => normalize(c) === normalize(v.color)));
      const referencePrice = signal.price ?? priceOf(signal.product);
      const closePrice = price !== null && referencePrice !== null &&
        Math.abs(price - referencePrice) <= Math.max(150, referencePrice * 0.25);
      const contribution = signal.weight * ((category ? 4 : 0) + (color ? 2 : 0) + (closePrice ? 1 : 0));
      score += contribution;
      if (contribution > strongest) {
        strongest = contribution;
        const source = signal.source === "wishlist" ? "your wishlist" : signal.source === "order" ? "a past order" : "a recently viewed style";
        reason = category ? `Same category as ${source}` : color ? `A color from ${source}` : `Similar price to ${source}`;
      }
    }
    if (!reason) reason = product.product_reviews.length ? "Popular with shoppers · based on review count" : "New to the collection";
    return { product, reason, score };
  }).sort((a, b) => b.score - a.score ||
    b.product.product_reviews.length - a.product.product_reviews.length ||
    b.product.created_at.localeCompare(a.product.created_at) || a.product.id.localeCompare(b.product.id));
}
