import { supabase } from "@/lib/supabase";
import { isDemoCatalog } from "@/features/catalog/catalog-source";
import type { Preference } from "./recommendations";

export async function fetchOrderPreferences(signal: AbortSignal): Promise<Preference[]> {
  if (!supabase || await isDemoCatalog()) return [];
  // Resolve the caller's Supabase profile UUID (never pass a Firebase UID string
  // to orders.user_id, which is a UUID FK to profiles.id — doing so triggers
  // Postgres error 22P02 and would also leak other customers' orders for staff).
  const { data: profileId, error: profileError } = await supabase.rpc("fitora_ensure_profile");
  if (profileError || !profileId) throw profileError ?? new Error("Could not resolve customer profile.");
  const { data, error } = await supabase.from("orders")
    .select("order_items(color,unit_price_bdt,product_variants(product_id))")
    .eq("user_id", profileId)
    .neq("status", "cancelled")
    .order("created_at", { ascending: false })
    .limit(30)
    .abortSignal(signal);
  if (error) throw error;
  const seen = new Set<string>();
  return (data ?? []).flatMap(order => order.order_items.flatMap(item => {
    const productId = item.product_variants?.product_id;
    if (!productId || seen.has(productId)) return [];
    seen.add(productId);
    return [{ productId, color: item.color, price: item.unit_price_bdt, source: "order" as const }];
  }));
}

export async function recordProductViewRemote(productId: string): Promise<void> {
  if (!supabase || await isDemoCatalog()) return;
  const { data: profileId, error: profileError } = await supabase.rpc("fitora_ensure_profile");
  if (profileError || !profileId) return;
  await supabase.from("product_views").insert({ user_id: profileId, product_id: productId });
}
