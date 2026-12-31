import { supabase, productImageBucket } from "@/lib/supabase";
import { isDemoCatalog } from "@/features/catalog/catalog-source";
import type { Json, Tables } from "@/lib/database.types";

export type HomepageSection = Tables<"homepage_sections">;
export type CmsPage = Tables<"cms_pages">;
export type NavigationItem = Tables<"navigation_items">;
export type StoreSetting = Tables<"store_settings">;
export type MediaAsset = Tables<"media_assets">;
export type Collection = Tables<"collections">;
export type Coupon = Tables<"coupons">;
export type InventoryMovement = Tables<"inventory_movements">;
export type StaffActivityLog = Tables<"staff_activity_logs">;

export type CustomerSummary = {
  id: string;
  firebase_uid: string;
  full_name: string | null;
  phone: string | null;
  account_status: string;
  staff_role: string | null;
  order_count: number;
  total_spent_bdt: number;
  last_order_at: string | null;
  created_at: string;
};

export type StoreInfoSetting = {
  name: string;
  tagline: string;
  contactEmail: string;
  contactPhone: string;
  address: string;
  currency: string;
  storeAvailable: boolean;
};
export type AnnouncementSetting = { enabled: boolean; text: string; secondaryText: string };
export type SocialLinksSetting = { instagram: string; facebook: string; tiktok: string; youtube: string };
export type CheckoutConfigSetting = { codEnabled: boolean; onlinePaymentEnabled: boolean; taxRatePercent: number; checkoutNotice: string };
export type SeoDefaultsSetting = { titleTemplate: string; defaultDescription: string };
export type TryOnConfigSetting = { status: "coming_soon" | "disabled"; headline: string; announcement: string; instructions: string; visible: boolean };

export const defaultStoreInfo: StoreInfoSetting = {
  name: "Fitora",
  tagline: "Style for all the moments that make a day yours.",
  contactEmail: "fitora.ai@proton.me",
  contactPhone: "",
  address: "Bangladesh",
  currency: "BDT",
  storeAvailable: true,
};
export const defaultAnnouncement: AnnouncementSetting = {
  enabled: true,
  text: "A little more you, in every look",
  secondaryText: "Discover the new collection",
};
export const defaultSocialLinks: SocialLinksSetting = { instagram: "", facebook: "", tiktok: "", youtube: "" };
export const defaultCheckoutConfig: CheckoutConfigSetting = {
  codEnabled: true,
  onlinePaymentEnabled: true,
  taxRatePercent: 0,
  checkoutNotice: "Prices and stock are rechecked securely when you place your order.",
};
export const defaultSeoDefaults: SeoDefaultsSetting = {
  titleTemplate: "%s — Fitora",
  defaultDescription: "Thoughtful contemporary fashion in Bangladesh. Prices in BDT.",
};
export const defaultTryOnConfig: TryOnConfigSetting = {
  status: "coming_soon",
  headline: "Virtual Try-On",
  announcement: "Our 3D fitting experience is in development and not active yet.",
  instructions: "When available, you will enter your height, weight, and skin tone on a product page to preview fit.",
  visible: true,
};

function db() {
  if (!supabase) throw new Error("Supabase is not configured.");
  return supabase;
}

export async function logStaffAction(action: string, entityType: string, entityId?: string | null, details?: Record<string, Json>) {
  if (!supabase || await isDemoCatalog()) return;
  await supabase.rpc("fitora_log_staff_action", {
    p_action: action,
    p_entity_type: entityType,
    p_entity_id: entityId ?? null,
    p_details: details ?? {},
  }).then(() => undefined, () => undefined);
}

export function exportCsv(filename: string, headers: string[], rows: (string | number | boolean | null | undefined)[][]) {
  const escape = (cell: string | number | boolean | null | undefined) => {
    const str = cell === null || cell === undefined ? "" : String(cell);
    // Neutralize formula injection in spreadsheet tools.
    const safe = /^[=+\-@\t\r]/.test(str) ? "'" + str : str;
    return `"${safe.replaceAll('"', '""')}"`;
  };
  const csv = [headers.map(escape).join(","), ...rows.map(row => row.map(escape).join(","))].join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Public Storefront CMS Readers (gracefully return null/[] if not migrated or in demo mode)
export async function fetchPublicSettings(signal?: AbortSignal): Promise<Record<string, Json>> {
  if (!supabase || await isDemoCatalog()) return {};
  const query = supabase.from("store_settings").select("key,value").eq("is_public", true);
  const { data, error } = signal ? await query.abortSignal(signal) : await query;
  if (error) return {};
  return Object.fromEntries((data ?? []).map(row => [row.key, row.value]));
}

export async function fetchPublicNavigation(signal?: AbortSignal): Promise<NavigationItem[]> {
  if (!supabase || await isDemoCatalog()) return [];
  const query = supabase.from("navigation_items").select("*").eq("is_visible", true).order("sort_order");
  const { data, error } = signal ? await query.abortSignal(signal) : await query;
  if (error) return [];
  return data ?? [];
}

export async function fetchPublicHomepageSections(signal?: AbortSignal): Promise<HomepageSection[]> {
  if (!supabase || await isDemoCatalog()) return [];
  const query = supabase.from("homepage_sections").select("*").eq("is_visible", true).order("sort_order");
  const { data, error } = signal ? await query.abortSignal(signal) : await query;
  if (error) return [];
  return data ?? [];
}

export async function fetchPublishedCmsPage(slug: string, signal: AbortSignal): Promise<CmsPage | null> {
  if (!supabase || await isDemoCatalog()) return null;
  const { data, error } = await supabase.from("cms_pages").select("*").eq("slug", slug).eq("is_published", true).abortSignal(signal).maybeSingle();
  if (error) throw error;
  return data;
}

// Admin CMS Data Operations
export async function adminHomepageSections(signal: AbortSignal): Promise<HomepageSection[]> {
  const { data, error } = await db().from("homepage_sections").select("*").order("sort_order").abortSignal(signal);
  if (error) throw new Error(error.message);
  return data ?? [];
}
export async function saveHomepageSection(input: Omit<Tables<"homepage_sections">, "id" | "updated_at">, id?: string) {
  const q = id ? db().from("homepage_sections").update(input).eq("id", id) : db().from("homepage_sections").insert(input);
  const { data, error } = await q.select("id").single();
  if (error) throw new Error(error.message);
  void logStaffAction(id ? "homepage_section_updated" : "homepage_section_created", "homepage_section", data.id, { key: input.section_key });
}
export async function deleteHomepageSection(id: string) {
  const { error } = await db().from("homepage_sections").delete().eq("id", id);
  if (error) throw new Error(error.message);
  void logStaffAction("homepage_section_deleted", "homepage_section", id);
}

export async function adminCmsPages(signal: AbortSignal): Promise<CmsPage[]> {
  const { data, error } = await db().from("cms_pages").select("*").order("title").abortSignal(signal);
  if (error) throw new Error(error.message);
  return data ?? [];
}
export async function saveCmsPage(input: Omit<Tables<"cms_pages">, "id" | "created_at" | "updated_at">, id?: string) {
  const q = id ? db().from("cms_pages").update(input).eq("id", id) : db().from("cms_pages").insert(input);
  const { data, error } = await q.select("id").single();
  if (error) throw new Error(error.message);
  void logStaffAction(id ? "cms_page_updated" : "cms_page_created", "cms_page", data.id, { slug: input.slug });
}
export async function deleteCmsPage(id: string) {
  const { error } = await db().from("cms_pages").delete().eq("id", id);
  if (error) throw new Error(error.message);
  void logStaffAction("cms_page_deleted", "cms_page", id);
}

export async function adminNavigationItems(signal: AbortSignal): Promise<NavigationItem[]> {
  const { data, error } = await db().from("navigation_items").select("*").order("location").order("sort_order").abortSignal(signal);
  if (error) throw new Error(error.message);
  return data ?? [];
}
export async function saveNavigationItem(input: Omit<Tables<"navigation_items">, "id" | "updated_at">, id?: string) {
  const q = id ? db().from("navigation_items").update(input).eq("id", id) : db().from("navigation_items").insert(input);
  const { data, error } = await q.select("id").single();
  if (error) throw new Error(error.message);
  void logStaffAction(id ? "navigation_updated" : "navigation_created", "navigation_item", data.id, { label: input.label });
}
export async function deleteNavigationItem(id: string) {
  const { error } = await db().from("navigation_items").delete().eq("id", id);
  if (error) throw new Error(error.message);
  void logStaffAction("navigation_deleted", "navigation_item", id);
}

export async function adminMediaAssets(signal: AbortSignal): Promise<MediaAsset[]> {
  const { data, error } = await db().from("media_assets").select("*").order("created_at", { ascending: false }).limit(200).abortSignal(signal);
  if (error) throw new Error(error.message);
  return data ?? [];
}
export async function uploadMediaAsset(file: File, altText: string): Promise<MediaAsset> {
  const extensions: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
  const ext = extensions[file.type];
  if (!ext || file.size === 0 || file.size > 5 * 1024 * 1024) {
    throw new Error("Choose a JPEG, PNG, or WebP image up to 5 MB.");
  }
  const path = `cms/${crypto.randomUUID()}.${ext}`;
  const { error: uploadError } = await db().storage.from(productImageBucket).upload(path, file, { contentType: file.type });
  if (uploadError) throw new Error(uploadError.message);
  const { data: profileId } = await db().rpc("fitora_ensure_profile");
  const { data, error } = await db().from("media_assets").insert({
    bucket: productImageBucket,
    storage_path: path,
    file_name: file.name,
    mime_type: file.type,
    size_bytes: file.size,
    alt_text: altText.trim() || file.name,
    uploaded_by: profileId ?? null,
  }).select("*").single();
  if (error) {
    await db().storage.from(productImageBucket).remove([path]);
    throw new Error(error.message);
  }
  void logStaffAction("media_uploaded", "media_asset", data.id, { path });
  return data;
}
export async function deleteMediaAsset(asset: MediaAsset) {
  const { error } = await db().from("media_assets").delete().eq("id", asset.id);
  if (error) throw new Error(error.message);
  await db().storage.from(asset.bucket).remove([asset.storage_path]);
  void logStaffAction("media_deleted", "media_asset", asset.id, { path: asset.storage_path });
}

export async function adminSaveSetting(key: string, value: Record<string, Json>, isPublic = true) {
  const { error } = await db().from("store_settings").upsert({ key, value, is_public: isPublic }, { onConflict: "key" });
  if (error) throw new Error(error.message);
  void logStaffAction("setting_updated", "store_setting", key);
}

export async function adminCollections(signal: AbortSignal): Promise<(Collection & { product_ids: string[] })[]> {
  const [cols, links] = await Promise.all([
    db().from("collections").select("*").order("sort_order").order("name").abortSignal(signal),
    db().from("collection_products").select("collection_id,product_id").abortSignal(signal),
  ]);
  if (cols.error) throw new Error(cols.error.message);
  if (links.error) throw new Error(links.error.message);
  const byCol = new Map<string, string[]>();
  for (const row of links.data ?? []) {
    const arr = byCol.get(row.collection_id) ?? [];
    arr.push(row.product_id);
    byCol.set(row.collection_id, arr);
  }
  return (cols.data ?? []).map(c => ({ ...c, product_ids: byCol.get(c.id) ?? [] }));
}
export async function saveCollection(
  input: Omit<Tables<"collections">, "id" | "created_at" | "updated_at">,
  productIds: string[],
  id?: string,
) {
  const q = id ? db().from("collections").update(input).eq("id", id) : db().from("collections").insert(input);
  const { data, error } = await q.select("id").single();
  if (error) throw new Error(error.message);
  await db().from("collection_products").delete().eq("collection_id", data.id);
  if (productIds.length) {
    const { error: linkErr } = await db().from("collection_products").insert(
      productIds.map((product_id, index) => ({ collection_id: data.id, product_id, sort_order: index })),
    );
    if (linkErr) throw new Error(linkErr.message);
  }
  void logStaffAction(id ? "collection_updated" : "collection_created", "collection", data.id, { slug: input.slug });
}
export async function deleteCollection(id: string) {
  const { error } = await db().from("collections").delete().eq("id", id);
  if (error) throw new Error(error.message);
  void logStaffAction("collection_deleted", "collection", id);
}

export async function adminCoupons(signal: AbortSignal): Promise<Coupon[]> {
  const { data, error } = await db().from("coupons").select("*").order("created_at", { ascending: false }).abortSignal(signal);
  if (error) throw new Error(error.message);
  return data ?? [];
}
export async function saveCoupon(input: Omit<Tables<"coupons">, "id" | "usage_count" | "created_at" | "updated_at">, id?: string) {
  const payload = { ...input, code: input.code.trim().toUpperCase() };
  const q = id ? db().from("coupons").update(payload).eq("id", id) : db().from("coupons").insert(payload);
  const { data, error } = await q.select("id").single();
  if (error) throw new Error(error.message);
  void logStaffAction(id ? "coupon_updated" : "coupon_created", "coupon", data.id, { code: payload.code });
}
export async function deleteCoupon(id: string) {
  const { error } = await db().from("coupons").delete().eq("id", id);
  if (error) throw new Error(error.message);
  void logStaffAction("coupon_deleted", "coupon", id);
}

export async function adminCustomers(): Promise<CustomerSummary[]> {
  const { data, error } = await db().rpc("fitora_list_customers");
  if (error) throw new Error(error.message);
  return (data ?? []) as CustomerSummary[];
}
export async function setCustomerAccountStatus(profileId: string, status: "active" | "suspended") {
  const { error } = await db().rpc("fitora_set_customer_status", { p_profile_id: profileId, p_status: status });
  if (error) throw new Error(error.message);
}

export async function adminInventoryMovements(signal: AbortSignal): Promise<(InventoryMovement & { product_variants?: { sku: string; size: string; color: string } | null; products?: { name: string } | null })[]> {
  const { data, error } = await db().from("inventory_movements")
    .select("*,product_variants(sku,size,color),products(name)")
    .order("created_at", { ascending: false })
    .limit(200)
    .abortSignal(signal);
  if (error) throw new Error(error.message);
  return (data ?? []) as never;
}

export async function adminReviews(signal: AbortSignal) {
  const { data, error } = await db().from("product_reviews")
    .select("*,products(name,slug)")
    .order("created_at", { ascending: false })
    .limit(200)
    .abortSignal(signal);
  if (error) throw new Error(error.message);
  return (data ?? []) as (Tables<"product_reviews"> & { products: { name: string; slug: string } | null })[];
}
export async function setReviewApproved(id: string, approved: boolean) {
  const { error } = await db().from("product_reviews").update({ is_approved: approved }).eq("id", id);
  if (error) throw new Error(error.message);
  void logStaffAction(approved ? "review_approved" : "review_hidden", "product_review", id);
}
export async function deleteReview(id: string) {
  const { error } = await db().from("product_reviews").delete().eq("id", id);
  if (error) throw new Error(error.message);
  void logStaffAction("review_deleted", "product_review", id);
}

export async function adminActivityLogs(signal: AbortSignal): Promise<StaffActivityLog[]> {
  const { data, error } = await db().from("staff_activity_logs").select("*").order("created_at", { ascending: false }).limit(150).abortSignal(signal);
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function validateCouponRemote(code: string, subtotal: number) {
  if (!supabase || await isDemoCatalog()) {
    return { valid: false, code: code.trim().toUpperCase(), discount_bdt: 0, message: "Coupons require a live checkout connection." };
  }
  const { data, error } = await supabase.rpc("fitora_validate_coupon", { p_code: code.trim().toUpperCase(), p_subtotal_bdt: subtotal });
  if (error) throw new Error(error.message);
  const row = data?.[0];
  return row ?? { valid: false, code: code.trim().toUpperCase(), discount_bdt: 0, message: "Could not validate coupon." };
}
