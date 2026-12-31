import { productRating, type CatalogProduct } from "./catalog-data";
import { rankShopProducts, type Preference } from "@/features/discovery/recommendations";

export const PAGE_SIZE = 12;
const SIZE_ORDER = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "2XL", "XXXL", "3XL", "4XL", "5XL"];
export function compareSizes(a: string, b: string) {
  const left = SIZE_ORDER.indexOf(a.trim().toUpperCase());
  const right = SIZE_ORDER.indexOf(b.trim().toUpperCase());
  if (left >= 0 && right >= 0) return left - right;
  if (left >= 0) return -1;
  if (right >= 0) return 1;
  return a.localeCompare(b, undefined, { numeric: true });
}
export function customerFacingSizes(sizes: Iterable<string>, selected = ""): string[] {
  const selectedSet = new Set(selected.split(",").map(s => s.trim()).filter(Boolean));
  return [...new Set(sizes)]
    .filter(size => size.trim().toLowerCase() !== "unspecified" || selectedSet.has(size))
    .sort(compareSizes);
}
export function productCountLabel(count: number): string {
  return `${count} ${count === 1 ? "product" : "products"}`;
}
export const sortOptions = [
  ["recommended", "Recommended mix"],
  ["newest", "Newest first"],
  ["price-asc", "Price: low to high"],
  ["price-desc", "Price: high to low"],
  ["rating", "Highest rated"],
  ["name", "Name A–Z"],
] as const;
export type Filters = { q: string; category: string; brand: string; size: string; color: string; min: string; max: string; rating: string; sort: string; inStock: boolean; page: number };
function amount(value: string) {
  return value !== "" && Number.isFinite(Number(value)) && Number(value) >= 0 ? Number(value) : null;
}
export function readFilters(params: URLSearchParams): Filters {
  const get = (key: string) => params.get(key)?.trim() ?? "";
  const page = Number(get("page"));
  const rating = get("rating").split(",").filter(value => /^[1-5]$/.test(value)).join(",");
  const sort = get("sort");
  return {
    q: get("q").slice(0, 120), category: get("category"), brand: get("brand"), size: get("size"), color: get("color"), inStock: get("stock") === "1",
    min: amount(get("min")) === null ? "" : get("min"), max: amount(get("max")) === null ? "" : get("max"),
    rating, sort: sortOptions.some(([key]) => key === sort) ? sort : "recommended",
    page: Number.isSafeInteger(page) && page > 0 ? page : 1,
  };
}
export function writeFilters(filters: Filters): URLSearchParams {
  const params = new URLSearchParams();
  for (const key of ["q", "category", "brand", "size", "color", "min", "max", "rating", "sort"] as const) {
    if (filters[key] && !(key === "sort" && filters[key] === "recommended")) params.set(key, filters[key]);
  }
  if (filters.inStock) params.set("stock", "1");
  if (filters.page > 1) params.set("page", String(filters.page));
  return params;
}
export function matchingVariants(product: CatalogProduct, filters: Filters) {
  const min = amount(filters.min), max = amount(filters.max);
  const sizes = filters.size ? filters.size.split(",") : [];
  const colors = filters.color ? filters.color.split(",") : [];
  return product.product_variants.filter(v =>
    (!sizes.length || sizes.includes(v.size)) && (!colors.length || colors.includes(v.color)) &&
    (min === null || v.price_bdt >= min) && (max === null || v.price_bdt <= max)
  );
}
export function filterProducts(products: CatalogProduct[], filters: Filters, preferences: Preference[] = []) {
  const q = filters.q.toLocaleLowerCase();
  const matched = products.filter(product => {
    const text = [product.name, product.description, product.categories?.name ?? ""].join(" ").toLocaleLowerCase();
    const rating = productRating(product);
    const needsVariant = !!(filters.size || filters.color || filters.min || filters.max);
    const available = product.product_variants.some(v => v.stock_confirmed && v.stock > 0);
    const categories = filters.category ? filters.category.split(",") : [];
    const ratings = filters.rating ? filters.rating.split(",").map(Number) : [];
    return (!q || text.includes(q)) && (!filters.brand || product.brand.toLowerCase() === filters.brand.toLowerCase()) && (!categories.length || categories.includes(product.categories?.slug ?? "")) &&
      (!ratings.length || (rating !== null && rating >= Math.min(...ratings))) &&
      (!filters.inStock || available) &&
      (!needsVariant || matchingVariants(product, filters).length > 0);
  });

  if (filters.sort === "recommended") {
    return rankShopProducts(matched, preferences).products;
  }

  const price = (p: CatalogProduct) => Math.min(...matchingVariants(p, filters).map(v => v.price_bdt));
  return matched.sort((a, b) => {
    const aAvailable = a.product_variants.some(v => v.stock_confirmed && v.stock > 0);
    const bAvailable = b.product_variants.some(v => v.stock_confirmed && v.stock > 0);
    if (aAvailable !== bAvailable) return Number(bAvailable) - Number(aAvailable);
    let diff = 0;
    if (filters.sort === "price-asc" || filters.sort === "price-desc") {
      const ap = price(a), bp = price(b);
      diff = ap === bp ? 0 : ap < bp ? -1 : 1;
      if (filters.sort === "price-desc" && Number.isFinite(ap) && Number.isFinite(bp)) diff *= -1;
    } else if (filters.sort === "rating") diff = (productRating(b) ?? -1) - (productRating(a) ?? -1);
    else if (filters.sort === "name") diff = a.name.localeCompare(b.name);
    else diff = Date.parse(b.created_at) - Date.parse(a.created_at);
    if (diff) return diff;
    return Number(bAvailable) - Number(aAvailable) || a.slug.localeCompare(b.slug);
  });
}
