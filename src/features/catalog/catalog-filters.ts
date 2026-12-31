import { productRating, type CatalogProduct } from "./catalog-data";

export const PAGE_SIZE = 12;
export const sortOptions = [
  ["newest", "Newest first"], ["price-asc", "Price: low to high"], ["price-desc", "Price: high to low"],
  ["rating", "Highest rated"], ["name", "Name A–Z"],
] as const;
export type Filters = { q: string; category: string; size: string; color: string; min: string; max: string; rating: string; sort: string; page: number };
function amount(value: string) {
  return value !== "" && Number.isFinite(Number(value)) && Number(value) >= 0 ? Number(value) : null;
}
export function readFilters(params: URLSearchParams): Filters {
  const get = (key: string) => params.get(key)?.trim() ?? "";
  const page = Number(get("page"));
  const rating = get("rating");
  const sort = get("sort");
  return {
    q: get("q").slice(0, 120), category: get("category"), size: get("size"), color: get("color"),
    min: amount(get("min")) === null ? "" : get("min"), max: amount(get("max")) === null ? "" : get("max"),
    rating: /^[1-5]$/.test(rating) ? rating : "", sort: sortOptions.some(([key]) => key === sort) ? sort : "newest",
    page: Number.isSafeInteger(page) && page > 0 ? page : 1,
  };
}
export function writeFilters(filters: Filters): URLSearchParams {
  const params = new URLSearchParams();
  for (const key of ["q","category","size","color","min","max","rating","sort"] as const) {
    if (filters[key] && !(key === "sort" && filters[key] === "newest")) params.set(key, filters[key]);
  }
  if (filters.page > 1) params.set("page", String(filters.page));
  return params;
}
export function matchingVariants(product: CatalogProduct, filters: Filters) {
  const min = amount(filters.min), max = amount(filters.max);
  return product.product_variants.filter(v =>
    (!filters.size || v.size === filters.size) && (!filters.color || v.color === filters.color) &&
    (min === null || v.price_bdt >= min) && (max === null || v.price_bdt <= max)
  );
}
export function filterProducts(products: CatalogProduct[], filters: Filters) {
  const q = filters.q.toLocaleLowerCase();
  const matched = products.filter(product => {
    const text = [product.name, product.description, product.categories?.name ?? ""].join(" ").toLocaleLowerCase();
    const rating = productRating(product);
    const needsVariant = !!(filters.size || filters.color || filters.min || filters.max);
    return (!q || text.includes(q)) && (!filters.category || product.categories?.slug === filters.category) &&
      (!filters.rating || (rating !== null && rating >= Number(filters.rating))) &&
      (!needsVariant || matchingVariants(product, filters).length > 0);
  });
  const price = (p: CatalogProduct) => Math.min(...matchingVariants(p, filters).map(v => v.price_bdt));
  return matched.sort((a,b) => {
    let diff = 0;
    if (filters.sort === "price-asc" || filters.sort === "price-desc") {
      const ap = price(a), bp = price(b);
      diff = ap === bp ? 0 : ap < bp ? -1 : 1;
      if (filters.sort === "price-desc" && Number.isFinite(ap) && Number.isFinite(bp)) diff *= -1;
    } else if (filters.sort === "rating") diff = (productRating(b) ?? -1) - (productRating(a) ?? -1);
    else if (filters.sort === "name") diff = a.name.localeCompare(b.name);
    else diff = Date.parse(b.created_at) - Date.parse(a.created_at);
    return diff || a.slug.localeCompare(b.slug);
  });
}

