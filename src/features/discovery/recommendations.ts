import type { CatalogProduct } from "@/features/catalog/catalog-data";

export type Preference = {
  productId: string;
  color?: string;
  source: "wishlist" | "cart" | "order" | "view";
  price?: number | null;
  timestamp?: number;
};

export type Recommendation = { product: CatalogProduct; reason: string; score: number };

const recommendWeights: Record<Preference["source"], number> = {
  wishlist: 3,
  cart: 2.5,
  order: 2,
  view: 1,
};

const shopWeights: Record<Preference["source"], number> = {
  wishlist: 4,
  cart: 3,
  order: 2.5,
  view: 1.5,
};

const normalize = (value: string) => value.trim().toLowerCase();

function priceOf(product: CatalogProduct) {
  return product.product_variants.length ? Math.min(...product.product_variants.map(v => v.price_bdt)) : null;
}

function isAvailable(product: CatalogProduct) {
  return product.product_variants.some(v => v.stock_confirmed && v.stock > 0);
}

function recencyFactor(timestamp?: number) {
  if (!timestamp || !Number.isFinite(timestamp)) return 1;
  const ageDays = Math.max(0, (Date.now() - timestamp) / 86_400_000);
  return Math.max(0.35, Math.exp(-ageDays / 14));
}

function compareCatalogFallback(a: CatalogProduct, b: CatalogProduct) {
  return (
    Number(isAvailable(b)) - Number(isAvailable(a)) ||
    b.product_reviews.length - a.product_reviews.length ||
    b.created_at.localeCompare(a.created_at) ||
    a.slug.localeCompare(b.slug) ||
    a.id.localeCompare(b.id)
  );
}

/**
 * Round-robin interleave across brands (e.g., Taaga women's / Taaga Man) and
 * categories within each brand so page 1 always presents a balanced mix
 * instead of dumping whichever group was seeded last.
 */
export function interleaveBalancedCatalog(products: CatalogProduct[]): CatalogProduct[] {
  if (products.length <= 1) return [...products];
  const byBrand = new Map<string, Map<string, CatalogProduct[]>>();
  for (const product of products) {
    const brandKey = normalize(product.brand || "fitora");
    const catKey = normalize(product.categories?.slug || "general");
    let cats = byBrand.get(brandKey);
    if (!cats) { cats = new Map(); byBrand.set(brandKey, cats); }
    let list = cats.get(catKey);
    if (!list) { list = []; cats.set(catKey, list); }
    list.push(product);
  }

  // Within each brand, interleave its categories round-robin first.
  const brandQueues = [...byBrand.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([, cats]) => {
      const catQueues = [...cats.entries()]
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([, list]) => [...list].sort(compareCatalogFallback));
      const brandTotal = catQueues.reduce((sum, q) => sum + q.length, 0);
      const mixed: CatalogProduct[] = [];
      let cursor = 0;
      while (mixed.length < brandTotal) {
        const queue = catQueues[cursor % catQueues.length];
        const next = queue.shift();
        if (next) mixed.push(next);
        cursor += 1;
      }
      return mixed;
    });

  // Then interleave brands round-robin (e.g., Taaga, Taaga Man, Taaga, Taaga Man...).
  const result: CatalogProduct[] = [];
  const total = products.length;
  let index = 0;
  while (result.length < total) {
    const queue = brandQueues[index % brandQueues.length];
    const next = queue.shift();
    if (next) result.push(next);
    index += 1;
  }
  return result;
}

/**
 * Diversity-aware greedy re-ranker: keeps the highest-scoring items at the
 * front while preventing long consecutive runs of the exact same category.
 */
function diversifyRanked(entries: { product: CatalogProduct; score: number }[]) {
  const remaining = [...entries];
  const result: CatalogProduct[] = [];
  while (remaining.length) {
    const last1 = result[result.length - 1]?.categories?.slug;
    const last2 = result[result.length - 2]?.categories?.slug;
    const blockedCat = last1 && last1 === last2 ? last1 : null;
    let pickIdx = 0;
    if (blockedCat) {
      const altIdx = remaining.findIndex(item => item.product.categories?.slug !== blockedCat);
      if (altIdx !== -1 && altIdx <= 6) pickIdx = altIdx;
    }
    const [picked] = remaining.splice(pickIdx, 1);
    result.push(picked.product);
  }
  return result;
}

export type ShopRanking = {
  products: CatalogProduct[];
  personalized: boolean;
  sources: Preference["source"][];
};

/**
 * Content-based preference-vector ranker for /fitora/shop.
 * - Cold-start (no signals): returns a balanced brand/category mix.
 * - Warm-start: builds weighted feature vectors (brand, category, color,
 *   and Gaussian price affinity) from wishlist, cart, orders, and recent
 *   views (with recency decay), ranks matching products to the top without
 *   hiding any catalog product, and applies light diversity smoothing.
 */
export function rankShopProducts(products: CatalogProduct[], preferences: Preference[]): ShopRanking {
  const byId = new Map(products.map(p => [p.id, p]));
  const signals = preferences.flatMap(pref => {
    const product = byId.get(pref.productId);
    if (!product) return [];
    const weight = shopWeights[pref.source] * (pref.source === "view" ? recencyFactor(pref.timestamp) : 1);
    return [{ ...pref, product, weight }];
  });

  if (!signals.length) {
    return {
      products: interleaveBalancedCatalog(products),
      personalized: false,
      sources: [],
    };
  }

  // Build normalized user taste profile vectors.
  const brandAffinity = new Map<string, number>();
  const categoryAffinity = new Map<string, number>();
  const colorAffinity = new Map<string, number>();
  let totalWeight = 0;
  let weightedPriceSum = 0;
  let priceWeightSum = 0;

  for (const signal of signals) {
    const w = signal.weight;
    totalWeight += w;
    const brand = normalize(signal.product.brand || "fitora");
    brandAffinity.set(brand, (brandAffinity.get(brand) ?? 0) + w);
    const cat = signal.product.categories?.slug ? normalize(signal.product.categories.slug) : "";
    if (cat) categoryAffinity.set(cat, (categoryAffinity.get(cat) ?? 0) + w);
    const colors = signal.color
      ? [normalize(signal.color)]
      : [...new Set(signal.product.product_variants.map(v => normalize(v.color)))];
    for (const color of colors) {
      if (color) colorAffinity.set(color, (colorAffinity.get(color) ?? 0) + w / Math.max(1, colors.length));
    }
    const refPrice = signal.price ?? priceOf(signal.product);
    if (refPrice !== null && Number.isFinite(refPrice)) {
      weightedPriceSum += refPrice * w;
      priceWeightSum += w;
    }
  }

  const priceCentroid = priceWeightSum > 0 ? weightedPriceSum / priceWeightSum : null;
  const priceSigma = priceCentroid !== null ? Math.max(500, priceCentroid * 0.45) : 1;
  const activeSources = [...new Set(signals.map(s => s.source))];

  // Start from balanced tie-break order so un-matched items remain evenly mixed.
  const balancedIndex = new Map(interleaveBalancedCatalog(products).map((p, idx) => [p.id, idx]));

  const scored = products.map(product => {
    const brandScore = (brandAffinity.get(normalize(product.brand || "fitora")) ?? 0) / Math.max(1, totalWeight);
    const cat = product.categories?.slug ? normalize(product.categories.slug) : "";
    const categoryScore = cat ? (categoryAffinity.get(cat) ?? 0) / Math.max(1, totalWeight) : 0;
    const colors = [...new Set(product.product_variants.map(v => normalize(v.color)))];
    const colorScore = colors.length
      ? Math.min(1, colors.reduce((sum, c) => sum + (colorAffinity.get(c) ?? 0), 0) / Math.max(1, totalWeight))
      : 0;
    const pPrice = priceOf(product);
    const priceScore = priceCentroid !== null && pPrice !== null
      ? Math.exp(-Math.pow((pPrice - priceCentroid) / priceSigma, 2))
      : 0;

    // Weighted cosine-like similarity score.
    const similarity = categoryScore * 0.45 + brandScore * 0.30 + colorScore * 0.15 + priceScore * 0.10;
    const reviewBoost = Math.min(0.05, product.product_reviews.length * 0.01);
    const score = similarity + reviewBoost;
    return { product, score, avail: Number(isAvailable(product)), tie: balancedIndex.get(product.id) ?? 0 };
  }).sort((a, b) =>
    b.avail - a.avail ||
    Math.round(b.score * 1000) - Math.round(a.score * 1000) ||
    a.tie - b.tie
  );

  // Separate confirmed-available and unavailable pools so available items stay ahead.
  const availablePool = scored.filter(entry => entry.avail === 1);
  const otherPool = scored.filter(entry => entry.avail === 0);

  return {
    products: [...diversifyRanked(availablePool), ...diversifyRanked(otherPool)],
    personalized: true,
    sources: activeSources,
  };
}

/**
 * Dedicated recommendation engine for /fitora/for-you.
 * Excludes already-wishlisted/ordered items and returns human-readable match reasons.
 */
export function recommend(products: CatalogProduct[], preferences: Preference[]): Recommendation[] {
  const byId = new Map(products.map(product => [product.id, product]));
  const signals = preferences.flatMap(pref => {
    const product = byId.get(pref.productId);
    return product ? [{ ...pref, product, weight: recommendWeights[pref.source] }] : [];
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
        const source = signal.source === "wishlist"
          ? "your wishlist"
          : signal.source === "cart"
            ? "your bag"
            : signal.source === "order"
              ? "a past order"
              : "a recently viewed style";
        reason = category ? `Same category as ${source}` : color ? `A color from ${source}` : `Similar price to ${source}`;
      }
    }
    if (!reason) reason = product.product_reviews.length ? "Popular with shoppers · based on review count" : "New to the collection";
    return { product, reason, score };
  }).sort((a, b) => b.score - a.score ||
    b.product.product_reviews.length - a.product.product_reviews.length ||
    b.product.created_at.localeCompare(a.product.created_at) || a.product.id.localeCompare(b.product.id));
}
