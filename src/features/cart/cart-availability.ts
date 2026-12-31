import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { useShopping, type CartAvailability } from "@/stores/shopping";

async function fetchAvailability(ids: string[], signal: AbortSignal): Promise<CartAvailability[]> {
  if (!supabase) throw new Error("Catalog connection unavailable");
  const variants: CartAvailability[] = [];
  for (let i = 0; i < ids.length; i += 50) {
    const { data, error } = await supabase.from("product_variants")
      .select("id,stock,price_bdt,products!inner(is_active)")
      .in("id", ids.slice(i, i + 50)).eq("products.is_active", true).abortSignal(signal);
    if (error) throw error;
    variants.push(...(data ?? []));
  }
  return variants;
}

export function useCartAvailability() {
  const cart = useShopping(state => state.cart);
  const ids = useMemo(() => cart.map(item => item.variantId).sort(), [cart]);
  const [notice, setNotice] = useState("");
  const query = useQuery({
    queryKey: ["cart", "availability", ids],
    queryFn: ({signal}) => fetchAvailability(ids, signal),
    enabled: !!supabase && ids.length > 0,
    staleTime: 15_000,
    retry: 1,
  });
  useEffect(() => {
    if (!query.data) return;
    const current = useShopping.getState().cart;
    const byId = new Map(query.data.map(variant => [variant.id, variant]));
    const changed = current.some(item => {
      if (!ids.includes(item.variantId)) return false;
      const variant = byId.get(item.variantId);
      return !variant || variant.stock < item.quantity || variant.price_bdt !== item.unitPrice;
    });
    if (changed) setNotice("Availability or prices changed. Your cart has been updated.");
    useShopping.getState().updateAvailability(ids, query.data);
  }, [query.data, ids]);
  return { checking: query.isFetching, failed: query.isError, connected: !!supabase, notice, retry: query.refetch };
}

