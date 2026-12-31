import { supabase, productImageBucket } from "@/lib/supabase";
import { isDemoCatalog } from "./catalog-source";
import { demoCatalog, useDemoStore } from "./demo-store";
import type { Json } from "@/lib/database.types";

export type Category = { id: string; name: string; slug: string };
export type ProductAttributes = Record<string,string>;
export type CatalogProduct = {
  id: string; sku: string | null; brand: string; source_url: string | null;
  attributes: ProductAttributes; specs_verified: boolean;
  slug: string; name: string; description: string; created_at: string;
  categories: Category | null;
  product_images: { storage_path: string; alt_text: string | null; sort_order: number }[];
  product_variants: { id: string; sku: string; size: string; color: string; price_bdt: number; stock: number; stock_confirmed: boolean }[];
  product_reviews: { rating: number }[];
};
export type ProductDetail = Omit<CatalogProduct, "product_variants"> & {
  model_path: string | null;
  product_variants: { id: string; sku: string; size: string; color: string; price_bdt: number; stock: number; stock_confirmed: boolean }[];
};
export type ProductReview = { id: string; rating: number; body: string | null; verified_purchase: boolean; created_at: string };
export class CatalogConfigurationError extends Error {
  constructor() { super("Supabase is not configured. Add your project URL and publishable key to .env.local."); }
}
function client() {
  if (!supabase) throw new CatalogConfigurationError();
  return supabase;
}
function normalizeAttributes(value:Json):ProductAttributes {
  if(!value||Array.isArray(value)||typeof value!=="object") return {};
  return Object.fromEntries(Object.entries(value).filter((entry):entry is [string,string]=>typeof entry[1]==="string"));
}
function normalizeProduct<T extends {attributes:Json}>(product:T):T&{attributes:ProductAttributes} {
  return {...product,attributes:normalizeAttributes(product.attributes)};
}
function productQuery(signal: AbortSignal) {
  return client().from("products").select(
    "id,sku,brand,source_url,attributes,specs_verified,slug,name,description,created_at,categories(id,name,slug),product_images(storage_path,alt_text,sort_order),product_variants(id,sku,size,color,price_bdt,stock,stock_confirmed),product_reviews(rating)", { count: "exact" }
  ).eq("is_active", true).order("created_at", { ascending: false }).order("id").abortSignal(signal);
}
export async function fetchCategories(signal: AbortSignal): Promise<Category[]> {
  if (await isDemoCatalog()) return useDemoStore.getState().categories.filter(c => c.is_active);
  const { data, error } = await client().from("categories").select("id,name,slug").eq("is_active", true).order("name").abortSignal(signal);
  if (error) throw error;
  return data ?? [];
}
export async function fetchNewArrivals(signal: AbortSignal, brand?: string): Promise<CatalogProduct[]> {
  if (await isDemoCatalog()) return demoCatalog().filter(product => !brand || product.brand === brand).slice(0, 8);
  const query = productQuery(signal);
  if (brand) query.eq("brand", brand);
  const { data, error } = await query.limit(100);
  if (error) throw error;
  return (data ?? []).map(normalizeProduct).sort((a,b) => Number(b.product_variants.some(v => v.stock_confirmed && v.stock > 0)) - Number(a.product_variants.some(v => v.stock_confirmed && v.stock > 0))).slice(0, 8);
}
export async function fetchProduct(slug: string, signal: AbortSignal): Promise<ProductDetail | null> {
  if (await isDemoCatalog()) return demoCatalog().find(product => product.slug === slug) ?? null;
  const { data, error } = await client().from("products").select(
    "id,sku,brand,source_url,attributes,specs_verified,slug,name,description,created_at,model_path,categories(id,name,slug),product_images(storage_path,alt_text,sort_order),product_variants(id,sku,size,color,price_bdt,stock,stock_confirmed),product_reviews(rating)"
  ).eq("slug", slug).eq("is_active", true).abortSignal(signal).maybeSingle();
  if (error) throw error;
  return data ? normalizeProduct(data) : null;
}
export async function fetchRelated(categoryId: string, productId: string, signal: AbortSignal): Promise<CatalogProduct[]> {
  if (await isDemoCatalog()) return demoCatalog().filter(p => p.categories?.id === categoryId && p.id !== productId).slice(0, 4);
  const { data, error } = await productQuery(signal).eq("category_id", categoryId).neq("id", productId).limit(4);
  if (error) throw error;
  return (data ?? []).map(normalizeProduct);
}
export async function fetchReviews(productId: string, signal: AbortSignal): Promise<ProductReview[]> {
  if (await isDemoCatalog()) return [];
  const { data, error } = await client().from("product_reviews").select("id,rating,body,verified_purchase,created_at")
    .eq("product_id", productId).eq("is_approved", true).order("created_at", { ascending: false }).order("id").abortSignal(signal);
  if (error) throw error;
  return data ?? [];
}
export async function submitProductReview(productId: string, rating: number, body: string): Promise<void> {
  if (await isDemoCatalog()) throw new Error("Reviews require a live catalog connection.");
  const { data: profileId, error: profileError } = await client().rpc("fitora_ensure_profile");
  if (profileError || !profileId) throw profileError ?? new Error("Sign in to submit a review.");
  const cleanBody = body.trim().slice(0, 2000) || null;
  const { error } = await client().from("product_reviews").upsert(
    { user_id: profileId, product_id: productId, rating, body: cleanBody },
    { onConflict: "user_id,product_id" },
  );
  if (error) throw error;
}
export async function fetchCatalog(signal: AbortSignal): Promise<CatalogProduct[]> {
  if (await isDemoCatalog()) return demoCatalog();
  const products: CatalogProduct[] = [];
  const batch = 100;
  for (let offset = 0; ; ) {
    const { data, error, count } = await productQuery(signal).range(offset, offset + batch - 1);
    if (error) throw error;
    const rows = data ?? [];
    if (!rows.length) break;
    products.push(...rows.map(normalizeProduct));
    offset += rows.length;
    if (count !== null && offset >= count) break;
  }
  return products;
}
export async function fetchProductsByIds(ids: string[], signal: AbortSignal): Promise<CatalogProduct[]> {
  if (!ids.length) return [];
  if (await isDemoCatalog()) return demoCatalog().filter(product => ids.includes(product.id));
  const products: CatalogProduct[] = [];
  for (let i = 0; i < ids.length; i += 100) {
    const { data, error } = await productQuery(signal).in("id", ids.slice(i, i + 100));
    if (error) throw error;
    products.push(...(data ?? []).map(normalizeProduct));
  }
  return products;
}
export function imageUrl(path: string): string | undefined {
  if (path.startsWith("https://")) return path;
  if (path.startsWith("data:image/")) return path;
  return supabase?.storage.from(productImageBucket).getPublicUrl(path).data.publicUrl;
}
export function productRating(product: CatalogProduct): number | null {
  const reviews = product.product_reviews;
  return reviews.length ? reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length : null;
}
export function formatBdt(amount: number) {
  return "৳ " + new Intl.NumberFormat("en-BD", { maximumFractionDigits: 2 }).format(amount);
}
export function formatBdtWhole(amount: number) {
  return "৳ " + new Intl.NumberFormat("en-BD", { maximumFractionDigits: 0 }).format(Math.round(amount));
}

