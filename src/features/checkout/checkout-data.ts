import { supabase } from "@/lib/supabase";

export type DeliveryZone = { code: string; label: string; fee_bdt: number };
// Illustrative rates for the checkout preview when no database is connected.
export const previewZones: DeliveryZone[] = [
  { code: "dhaka", label: "Dhaka city", fee_bdt: 70 },
  { code: "outside-dhaka", label: "Outside Dhaka", fee_bdt: 130 },
];
export async function fetchDeliveryZones(signal: AbortSignal): Promise<DeliveryZone[]> {
  if (!supabase) throw new Error("Delivery rates are unavailable");
  const { data, error } = await supabase.from("delivery_zones").select("code,label,fee_bdt").order("fee_bdt").abortSignal(signal);
  if (error) throw error;
  return data ?? [];
}

