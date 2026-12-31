import { supabase, productImageBucket } from "@/lib/supabase";
import type { Tables } from "@/lib/database.types";

export type AdminCategory = Tables<"categories">;
export type AdminProduct = Tables<"products"> & {
  categories: { name: string; is_active: boolean } | null;
  product_variants: Tables<"product_variants">[];
  product_images: Tables<"product_images">[];
};
export type AdminOrder = Pick<Tables<"orders">, "id" | "status" | "total_bdt" | "payment_status" | "payment_method" | "created_at">;
export type AdminOrderDetail = Tables<"orders"> & { order_items: Tables<"order_items">[] };
export type LowStock = Pick<Tables<"product_variants">, "id" | "product_id" | "sku" | "size" | "color" | "stock"> & {
  products: { name: string; is_active: boolean };
};
function db() {
  if (!supabase) throw new Error("Supabase is not configured. Add the project URL and publishable key to .env.local.");
  return supabase;
}
type Page<T> = { data: T[] | null; error: { message: string } | null; count: number | null };
async function allRows<T>(getPage: (from: number, to: number) => PromiseLike<Page<T>>): Promise<T[]> {
  const rows: T[] = [];
  for (;;) {
    const { data, error, count } = await getPage(rows.length, rows.length + 499);
    if (error) throw new Error(error.message);
    if (!data?.length) break;
    rows.push(...data);
    if (count !== null && rows.length >= count) break;
  }
  return rows;
}
export function adminCategories(signal: AbortSignal) {
  return allRows<AdminCategory>((from,to) => db().from("categories").select("*", {count:"exact"})
    .order("name").order("id").range(from,to).abortSignal(signal));
}
export function adminProducts(signal: AbortSignal) {
  return allRows<AdminProduct>((from,to) => db().from("products")
    .select("*,categories(name,is_active),product_variants(*),product_images(*)", {count:"exact"})
    .order("created_at", {ascending:false}).order("id").range(from,to).abortSignal(signal));
}
export async function adminProduct(id: string, signal: AbortSignal): Promise<AdminProduct | null> {
  const { data, error } = await db().from("products").select("*,categories(name,is_active),product_variants(*),product_images(*)")
    .eq("id", id).abortSignal(signal).maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}
export type ProductInput = Pick<Tables<"products">, "name" | "slug" | "description" | "category_id" | "is_active" | "model_path">;
export async function saveProduct(input: ProductInput, id?: string): Promise<string> {
  const query = id ? db().from("products").update(input).eq("id", id) : db().from("products").insert(input);
  const { data, error } = await query.select("id").single();
  if (error) throw new Error(error.message);
  return data.id;
}
export async function archiveProduct(id: string, active: boolean) {
  const { error } = await db().from("products").update({is_active:active}).eq("id", id).select("id").single();
  if (error) throw new Error(error.message);
}
export async function saveCategory(input: Pick<AdminCategory, "name" | "slug" | "is_active">, id?: string) {
  const query = id ? db().from("categories").update(input).eq("id", id) : db().from("categories").insert(input);
  const { error } = await query.select("id").single();
  if (error) throw new Error(error.message);
}
export type VariantInput = Pick<Tables<"product_variants">, "sku" | "size" | "color" | "price_bdt" | "stock">;
export async function saveVariant(productId: string, input: VariantInput, id?: string) {
  const query = id ? db().from("product_variants").update(input).eq("id", id).eq("product_id", productId)
    : db().from("product_variants").insert({...input, product_id:productId});
  const { error } = await query.select("id").single();
  if (error) throw new Error(error.message);
}
export async function uploadProductImage(productId: string, file: File, sortOrder: number) {
  const extensions: Record<string,string> = {"image/jpeg":"jpg", "image/png":"png", "image/webp":"webp"};
  const extension = extensions[file.type];
  if (!extension || file.size > 5 * 1024 * 1024 || file.size === 0) throw new Error("Choose a JPEG, PNG or WebP image up to 5 MB.");
  const path = productId + "/" + crypto.randomUUID() + "." + extension;
  const { error: uploadError } = await db().storage.from(productImageBucket).upload(path, file, {contentType:file.type});
  if (uploadError) throw new Error(uploadError.message);
  const { error } = await db().from("product_images").insert({product_id:productId, storage_path:path, sort_order:sortOrder, alt_text:file.name});
  if (error) throw new Error("Image uploaded, but its product record could not be saved. " + error.message);
}
export function adminOrders(signal: AbortSignal) {
  return allRows<AdminOrder>((from,to) => db().from("orders")
    .select("id,status,total_bdt,payment_status,payment_method,created_at", {count:"exact"})
    .order("created_at", {ascending:false}).order("id").range(from,to).abortSignal(signal));
}
export async function adminOrder(id: string, signal: AbortSignal): Promise<AdminOrderDetail | null> {
  const { data, error } = await db().from("orders").select("*,order_items(*)").eq("id", id).abortSignal(signal).maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}
export async function updateOrderStatus(id: string, status: string, previousStatus: string) {
  if (!nextOrderStatuses(previousStatus).includes(status)) throw new Error("This status change is unavailable.");
  const { error } = await db().from("orders").update({status}).eq("id", id).eq("status", previousStatus).select("id").single();
  if (error) throw new Error(error.message);
}
export function lowStock(signal: AbortSignal) {
  return allRows<LowStock>((from,to) => db().from("product_variants")
    .select("id,product_id,sku,size,color,stock,products!inner(name,is_active)", {count:"exact"})
    .eq("products.is_active", true).lte("stock", 5).order("stock").order("id").range(from,to).abortSignal(signal));
}
export const orderStatuses = ["pending","confirmed","processing","shipped","delivered","cancelled"] as const;
export function nextOrderStatuses(status: string): string[] {
  const index = orderStatuses.indexOf(status as typeof orderStatuses[number]);
  if (index < 0 || status === "delivered" || status === "cancelled") return [];
  const next = orderStatuses[index + 1];
  return status === "shipped" ? [next] : [next, "cancelled"];
}
export function slugify(value: string) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

