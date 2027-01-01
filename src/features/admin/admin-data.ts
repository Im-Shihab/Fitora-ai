import { supabase, productImageBucket } from "@/lib/supabase";
import type { Tables } from "@/lib/database.types";
import { isDemoCatalog } from "@/features/catalog/catalog-source";
import { useDemoStore } from "@/features/catalog/demo-store";

export type AdminCategory = Tables<"categories">;
export type AdminProduct = Tables<"products"> & {
  categories: { name: string; is_active: boolean } | null;
  product_variants: Tables<"product_variants">[];
  product_images: Tables<"product_images">[];
};
export type AdminOrder = Pick<Tables<"orders">, "id" | "status" | "total_bdt" | "payment_status" | "payment_method" | "created_at">;
export type AdminOrderDetail = Tables<"orders"> & { order_items: Tables<"order_items">[] };
export type LowStock = Pick<Tables<"product_variants">, "id" | "product_id" | "sku" | "size" | "color" | "stock" | "stock_confirmed"> & {
  products: { name: string; is_active: boolean };
};
export type TopSellingProduct = {
  key: string;
  product_name: string;
  variant_id: string | null;
  quantity: number;
  revenue_bdt: number;
};
export type RecentCustomerMessage = Pick<Tables<"messages">, "id" | "user_id" | "body" | "created_at" | "staff_read_at" | "order_id">;
export type RecentStaffActivity = Pick<Tables<"staff_activity_logs">, "id" | "action" | "entity_type" | "entity_id" | "actor_role" | "created_at">;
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
export async function adminCategories(signal: AbortSignal) {
  if (await isDemoCatalog()) return useDemoStore.getState().categories;
  return allRows<AdminCategory>((from,to) => db().from("categories").select("*", {count:"exact"})
    .order("name").order("id").range(from,to).abortSignal(signal));
}
export async function adminProducts(signal: AbortSignal) {
  if (await isDemoCatalog()) {
    const { products, categories } = useDemoStore.getState();
    return products.map(p => ({...p, categories: categories.find(c => c.id === p.category_id) ?? null}));
  }
  return allRows<AdminProduct>((from,to) => db().from("products")
    .select("*,categories(name,is_active),product_variants(*),product_images(*)", {count:"exact"})
    .order("created_at", {ascending:false}).order("id").range(from,to).abortSignal(signal));
}
export async function adminProduct(id: string, signal: AbortSignal): Promise<AdminProduct | null> {
  if (await isDemoCatalog()) return (await adminProducts(signal)).find(p => p.id === id) ?? null;
  const { data, error } = await db().from("products").select("*,categories(name,is_active),product_variants(*),product_images(*)")
    .eq("id", id).abortSignal(signal).maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}
export type ProductInput = Pick<Tables<"products">, "name" | "slug" | "description" | "category_id" | "is_active" | "model_path"> &
  Partial<Pick<Tables<"products">, "status" | "is_featured" | "compare_at_price_bdt" | "seo_title" | "seo_description">>;
export async function saveProduct(input: ProductInput, id?: string): Promise<string> {
  if (await isDemoCatalog()) {
    const state = useDemoStore.getState();
    if (state.products.some(p => p.slug === input.slug && p.id !== id)) throw new Error("That product slug already exists.");
    if (!state.categories.some(c => c.id === input.category_id)) throw new Error("Category not found.");
    const productId = id ?? crypto.randomUUID();
    const existing = state.products.find(p => p.id === id);
    const product = {
      ...input, id: productId, sku: existing?.sku ?? null, brand: existing?.brand ?? "Fitora",
      source_url: existing?.source_url ?? null, attributes: existing?.attributes ?? {}, specs_verified: existing?.specs_verified ?? false,
      status: input.status ?? (input.is_active ? "published" : "archived"),
      is_featured: input.is_featured ?? existing?.is_featured ?? false,
      compare_at_price_bdt: input.compare_at_price_bdt ?? existing?.compare_at_price_bdt ?? null,
      seo_title: input.seo_title ?? existing?.seo_title ?? null,
      seo_description: input.seo_description ?? existing?.seo_description ?? null,
      created_at: existing?.created_at ?? new Date().toISOString(),
      updated_at: new Date().toISOString(),
      product_images: existing?.product_images ?? [], product_variants: existing?.product_variants ?? [],
    };
    state.change(s => ({products: [...s.products.filter(p => p.id !== productId), product]}));
    return productId;
  }
  const query = id ? db().from("products").update(input).eq("id", id) : db().from("products").insert(input);
  const { data, error } = await query.select("id").single();
  if (error) throw new Error(error.message);
  return data.id;
}
export async function archiveProduct(id: string, active: boolean) {
  if (await isDemoCatalog()) {
    useDemoStore.getState().change(s => ({products: s.products.map(p => p.id === id ? {...p, is_active: active} : p)}));
    return;
  }
  const { error } = await db().from("products").update({is_active:active}).eq("id", id).select("id").single();
  if (error) throw new Error(error.message);
}
export type CategoryInput = Pick<AdminCategory, "name" | "slug" | "is_active"> &
  Partial<Pick<AdminCategory, "parent_id" | "description" | "image_path" | "sort_order" | "seo_title" | "seo_description">>;
export async function saveCategory(input: CategoryInput, id?: string) {
  if (await isDemoCatalog()) {
    const state = useDemoStore.getState();
    if (state.categories.some(c => c.slug === input.slug && c.id !== id)) throw new Error("That category slug already exists.");
    const existing = state.categories.find(c => c.id === id);
    const category = {
      ...input, id: id ?? crypto.randomUUID(),
      parent_id: input.parent_id ?? existing?.parent_id ?? null,
      description: input.description ?? existing?.description ?? "",
      image_path: input.image_path ?? existing?.image_path ?? null,
      sort_order: input.sort_order ?? existing?.sort_order ?? 0,
      seo_title: input.seo_title ?? existing?.seo_title ?? null,
      seo_description: input.seo_description ?? existing?.seo_description ?? null,
      created_at: existing?.created_at ?? new Date().toISOString(),
    };
    state.change(s => ({categories: [...s.categories.filter(c => c.id !== category.id), category]}));
    return;
  }
  const query = id ? db().from("categories").update(input).eq("id", id) : db().from("categories").insert(input);
  const { error } = await query.select("id").single();
  if (error) throw new Error(error.message);
}
export type VariantInput = Pick<Tables<"product_variants">, "sku" | "size" | "color" | "price_bdt" | "stock">;
export async function saveVariant(productId: string, input: VariantInput, id?: string) {
  if (await isDemoCatalog()) {
    const state = useDemoStore.getState();
    const product = state.products.find(p => p.id === productId);
    if (!product) throw new Error("Product not found.");
    if (product.product_variants.some(v => v.id !== id && (v.sku === input.sku || (v.size === input.size && v.color === input.color))))
      throw new Error("That SKU or size and color already exists.");
    const variant = {...input, id: id ?? crypto.randomUUID(), product_id: productId,
      stock_confirmed:true,
      created_at: product.product_variants.find(v => v.id === id)?.created_at ?? new Date().toISOString()};
    state.change(s => ({products: s.products.map(p => p.id === productId ? {...p,
      product_variants: [...p.product_variants.filter(v => v.id !== variant.id), variant]} : p)}));
    return;
  }
  const query = id ? db().from("product_variants").update({...input,stock_confirmed:true}).eq("id", id).eq("product_id", productId)
    : db().from("product_variants").insert({...input, product_id:productId, stock_confirmed:true});
  const { error } = await query.select("id").single();
  if (error) throw new Error(error.message);
}
export async function saveVariantStock(productId: string, variantId: string, stock: number) {
  if (!Number.isInteger(stock) || stock < 0) throw new Error("Stock must be a nonnegative integer.");
  if (await isDemoCatalog()) {
    useDemoStore.getState().change(s => ({products: s.products.map(p => p.id === productId ? {...p,
      product_variants: p.product_variants.map(v => v.id === variantId ? {...v, stock, stock_confirmed: true} : v)} : p)}));
    return;
  }
  const { error } = await db().from("product_variants").update({ stock, stock_confirmed: true })
    .eq("id", variantId).eq("product_id", productId).select("id").single();
  if (error) throw new Error(error.message);
}
export async function saveBulkVariantStock(variantIds: string[], stock: number) {
  if (!variantIds.length) throw new Error("Select at least one SKU.");
  if (!Number.isInteger(stock) || stock < 0) throw new Error("Stock must be a nonnegative integer.");
  if (await isDemoCatalog()) {
    const idSet = new Set(variantIds);
    useDemoStore.getState().change(s => ({
      products: s.products.map(p => ({
        ...p,
        product_variants: p.product_variants.map(v => idSet.has(v.id) ? { ...v, stock, stock_confirmed: true } : v),
      })),
    }));
    return variantIds.length;
  }
  const uniqueIds = [...new Set(variantIds)];
  for (let i = 0; i < uniqueIds.length; i += 50) {
    const chunk = uniqueIds.slice(i, i + 50);
    const { error } = await db()
      .from("product_variants")
      .update({ stock, stock_confirmed: true })
      .in("id", chunk);
    if (error) throw new Error(error.message);
  }
  return uniqueIds.length;
}
export async function deleteProductImage(productId: string, imageId: string, storagePath: string) {
  if (await isDemoCatalog()) {
    useDemoStore.getState().change(s => ({products: s.products.map(p => p.id === productId ?
      {...p, product_images: p.product_images.filter(i => i.id !== imageId)} : p)}));
    return;
  }
  const { error } = await db().from("product_images").delete().eq("id", imageId).eq("product_id", productId);
  if (error) throw new Error(error.message);
  if (!storagePath.startsWith("https://") && !storagePath.startsWith("data:")) {
    await db().storage.from(productImageBucket).remove([storagePath]);
  }
}
export async function uploadProductImage(productId: string, file: File, sortOrder: number, altText?: string) {
  const extensions: Record<string,string> = {"image/jpeg":"jpg", "image/png":"png", "image/webp":"webp"};
  const extension = extensions[file.type];
  if (!extension || file.size > 5 * 1024 * 1024 || file.size === 0) throw new Error("Choose a JPEG, PNG or WebP image up to 5 MB.");
  const label = altText?.trim().slice(0, 160) || file.name;
  if (await isDemoCatalog()) {
    if (file.size > 1024 * 1024) throw new Error("Local demo images must be 1 MB or smaller.");
    const data = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error("Couldn’t read the image."));
      reader.readAsDataURL(file);
    });
    const image = {id: crypto.randomUUID(), product_id: productId, storage_path: data,
      alt_text: label, sort_order: sortOrder, created_at: new Date().toISOString()};
    useDemoStore.getState().change(s => ({products: s.products.map(p => p.id === productId ?
      {...p, product_images: [...p.product_images, image]} : p)}));
    return;
  }
  const path = productId + "/" + crypto.randomUUID() + "." + extension;
  const { error: uploadError } = await db().storage.from(productImageBucket).upload(path, file, {contentType:file.type});
  if (uploadError) throw new Error(uploadError.message);
  const { error } = await db().from("product_images").insert({product_id:productId, storage_path:path, sort_order:sortOrder, alt_text:label});
  if (error) {
    const { error: cleanupError } = await db().storage.from(productImageBucket).remove([path]);
    throw new Error(cleanupError
      ? `Image record could not be saved (${error.message}); uploaded file cleanup also failed (${cleanupError.message}).`
      : `Image uploaded, but its product record could not be saved. ${error.message}`);
  }
}
export async function uploadProductImages(
  productId: string,
  items: { file: File; altText?: string }[],
  startingSortOrder: number,
): Promise<{ uploaded: number; failed: string[] }> {
  let uploaded = 0;
  const failed: string[] = [];
  for (let i = 0; i < items.length; i++) {
    const { file, altText } = items[i];
    try {
      await uploadProductImage(productId, file, startingSortOrder + uploaded, altText);
      uploaded++;
    } catch (err) {
      failed.push(`${file.name}: ${err instanceof Error ? err.message : "Upload failed."}`);
    }
  }
  return { uploaded, failed };
}
export async function saveProductImageOrder(productId: string, orderedImageIds: string[]) {
  if (!orderedImageIds.length) return;
  if (await isDemoCatalog()) {
    useDemoStore.getState().change(s => ({
      products: s.products.map(p => p.id !== productId ? p : {
        ...p,
        product_images: p.product_images.map(img => {
          const next = orderedImageIds.indexOf(img.id);
          return next >= 0 ? { ...img, sort_order: next } : img;
        }),
      }),
    }));
    return;
  }
  for (let i = 0; i < orderedImageIds.length; i++) {
    const { error } = await db()
      .from("product_images")
      .update({ sort_order: i })
      .eq("id", orderedImageIds[i])
      .eq("product_id", productId);
    if (error) throw new Error(error.message);
  }
}
export async function updateProductImageAlt(productId: string, imageId: string, altText: string) {
  const clean = altText.trim().slice(0, 160) || null;
  if (await isDemoCatalog()) {
    useDemoStore.getState().change(s => ({
      products: s.products.map(p => p.id !== productId ? p : {
        ...p,
        product_images: p.product_images.map(img => img.id === imageId ? { ...img, alt_text: clean } : img),
      }),
    }));
    return;
  }
  const { error } = await db()
    .from("product_images")
    .update({ alt_text: clean })
    .eq("id", imageId)
    .eq("product_id", productId);
  if (error) throw new Error(error.message);
}
export async function adminOrders(signal: AbortSignal) {
  if (await isDemoCatalog()) return useDemoStore.getState().orders;
  return allRows<AdminOrder>((from,to) => db().from("orders")
    .select("id,status,total_bdt,payment_status,payment_method,created_at", {count:"exact"})
    .order("created_at", {ascending:false}).order("id").range(from,to).abortSignal(signal));
}
export async function adminOrder(id: string, signal: AbortSignal): Promise<AdminOrderDetail | null> {
  if (await isDemoCatalog()) return useDemoStore.getState().orders.find(o => o.id === id) ?? null;
  const { data, error } = await db().from("orders").select("*,order_items(*)").eq("id", id).abortSignal(signal).maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}
export async function updateOrderStatus(id: string, status: string, previousStatus: string) {
  if (!nextOrderStatuses(previousStatus).includes(status)) throw new Error("This status change is unavailable.");
  if (await isDemoCatalog()) {
    const state = useDemoStore.getState();
    if (!state.orders.some(o => o.id === id && o.status === previousStatus)) throw new Error("Order status changed. Refresh and try again.");
    state.change(s => ({orders: s.orders.map(o => o.id === id ? {...o, status} : o)}));
    return;
  }
  const { error } = await db().rpc("fitora_update_order_status", {
    p_order_id: id, p_expected_status: previousStatus, p_next_status: status,
  });
  if (error) throw new Error(error.message);
}
export async function updateOrderTracking(id: string, carrier: string, number: string, url: string) {
  if (await isDemoCatalog()) throw new Error("Shipment tracking is available for live orders only.");
  const { error } = await db().rpc("fitora_update_order_tracking", {
    p_order_id:id, p_carrier:carrier.trim(), p_number:number.trim(), p_url:url.trim()||null,
  });
  if (error) throw new Error(error.message);
}
export async function adminOrderHistory(orderId: string, signal: AbortSignal): Promise<Tables<"order_status_history">[]> {
  if (await isDemoCatalog()) return [];
  const { data, error } = await db().from("order_status_history")
    .select("*").eq("order_id", orderId).order("created_at", { ascending: false }).abortSignal(signal);
  if (error) throw new Error(error.message);
  return data ?? [];
}
export async function updateOrderNotes(id: string, notes: string) {
  if (await isDemoCatalog()) {
    useDemoStore.getState().change(s => ({ orders: s.orders.map(o => o.id === id ? { ...o, admin_notes: notes } : o) }));
    return;
  }
  const { error } = await db().rpc("fitora_update_order_notes", { p_order_id: id, p_notes: notes });
  if (error) throw new Error(error.message);
}
export async function bulkArchiveProducts(ids: string[], active: boolean) {
  if (!ids.length) return;
  if (await isDemoCatalog()) {
    useDemoStore.getState().change(s => ({ products: s.products.map(p => ids.includes(p.id) ? { ...p, is_active: active } : p) }));
    return;
  }
  const { error } = await db().from("products").update({ is_active: active }).in("id", ids);
  if (error) throw new Error(error.message);
}
export async function markCodOrderPaid(id: string) {
  if (await isDemoCatalog()) {
    useDemoStore.getState().change(s => ({orders: s.orders.map(o =>
      o.id === id && o.payment_method === "cash_on_delivery" && o.status === "delivered"
        ? {...o, payment_status: "paid"} : o)}));
    return;
  }
  const { error } = await db().rpc("fitora_mark_cod_paid", { p_order_id: id });
  if (error) throw new Error(error.message);
}
export async function lowStock(signal: AbortSignal) {
  if (await isDemoCatalog()) return useDemoStore.getState().products.filter(p => p.is_active)
    .flatMap(p => p.product_variants.filter(v => !v.stock_confirmed || v.stock <= 5).map(v => ({...v, products: {name: p.name, is_active: p.is_active}})));
  return allRows<LowStock>((from,to) => db().from("product_variants")
    .select("id,product_id,sku,size,color,stock,stock_confirmed,products!inner(name,is_active)", {count:"exact"})
    .eq("products.is_active", true).or("stock_confirmed.eq.false,stock.lte.5").order("stock").order("id").range(from,to).abortSignal(signal));
}
export async function adminTopProducts(days: number | null, signal: AbortSignal): Promise<TopSellingProduct[]> {
  if (await isDemoCatalog()) {
    const cutoff = days ? Date.now() - days * 86_400_000 : 0;
    const map = new Map<string, TopSellingProduct>();
    for (const order of useDemoStore.getState().orders) {
      if (order.status === "cancelled") continue;
      if (cutoff && Date.parse(order.created_at) < cutoff) continue;
      for (const item of order.order_items) {
        const key = item.product_name.toLowerCase();
        const prev = map.get(key) ?? { key, product_name: item.product_name, variant_id: item.variant_id, quantity: 0, revenue_bdt: 0 };
        prev.quantity += item.quantity;
        prev.revenue_bdt = (Math.round(prev.revenue_bdt * 100) + Math.round(Number(item.line_total_bdt) * 100)) / 100;
        map.set(key, prev);
      }
    }
    return [...map.values()].sort((a, b) => b.revenue_bdt - a.revenue_bdt || b.quantity - a.quantity).slice(0, 5);
  }
  const cutoffIso = days ? new Date(Date.now() - days * 86_400_000).toISOString() : null;
  let query = db()
    .from("order_items")
    .select("variant_id,product_name,quantity,line_total_bdt,orders!inner(created_at,status)")
    .neq("orders.status", "cancelled")
    .limit(500)
    .abortSignal(signal);
  if (cutoffIso) query = query.gte("orders.created_at", cutoffIso);
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  const map = new Map<string, TopSellingProduct>();
  for (const row of data ?? []) {
    const key = row.product_name.toLowerCase();
    const prev = map.get(key) ?? { key, product_name: row.product_name, variant_id: row.variant_id, quantity: 0, revenue_bdt: 0 };
    prev.quantity += Number(row.quantity) || 0;
    prev.revenue_bdt = (Math.round(prev.revenue_bdt * 100) + Math.round(Number(row.line_total_bdt) * 100)) / 100;
    if (!prev.variant_id && row.variant_id) prev.variant_id = row.variant_id;
    map.set(key, prev);
  }
  return [...map.values()].sort((a, b) => b.revenue_bdt - a.revenue_bdt || b.quantity - a.quantity).slice(0, 5);
}
export async function adminRecentMessages(signal: AbortSignal): Promise<RecentCustomerMessage[]> {
  if (await isDemoCatalog()) return [];
  const { data, error } = await db()
    .from("messages")
    .select("id,user_id,body,created_at,staff_read_at,order_id")
    .eq("sender_kind", "customer")
    .order("created_at", { ascending: false })
    .limit(6)
    .abortSignal(signal);
  if (error) throw new Error(error.message);
  return data ?? [];
}
export async function adminRecentStaffActivity(signal: AbortSignal): Promise<RecentStaffActivity[]> {
  if (await isDemoCatalog()) return [];
  const { data, error } = await db()
    .from("staff_activity_logs")
    .select("id,action,entity_type,entity_id,actor_role,created_at")
    .order("created_at", { ascending: false })
    .limit(6)
    .abortSignal(signal);
  if (error) throw new Error(error.message);
  return data ?? [];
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

