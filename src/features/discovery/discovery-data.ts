import { supabase } from "@/lib/supabase";
import type { Preference } from "./recommendations";

export async function fetchOrderPreferences(userId: string, signal: AbortSignal): Promise<Preference[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.from("orders")
    .select("order_items(color,unit_price_bdt,product_variants(product_id))")
    .eq("user_id", userId).neq("status", "cancelled")
    .order("created_at", { ascending: false }).limit(30).abortSignal(signal);
  if (error) throw error;
  const seen = new Set<string>();
  return (data ?? []).flatMap(order => order.order_items.flatMap(item => {
    const productId = item.product_variants?.product_id;
    if (!productId || seen.has(productId)) return [];
    seen.add(productId);
    return [{ productId, color: item.color, price: item.unit_price_bdt, source: "order" as const }];
  }));
}
