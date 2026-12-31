import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { useShopping, type CartAvailability } from "@/stores/shopping";
import { useDemoStore } from "@/features/catalog/demo-store";
import { isDemoCatalog, useCatalogSource } from "@/features/catalog/catalog-source";

async function fetchAvailability(ids: string[], signal: AbortSignal): Promise<CartAvailability[]> {
  const demo = (await isDemoCatalog() ? useDemoStore.getState().products : []).filter(p => p.is_active).flatMap(product => product.product_variants)
    .filter(variant => ids.includes(variant.id))
    .map(variant => ({ id: variant.id, stock: variant.stock, price_bdt: variant.price_bdt, stock_confirmed: variant.stock_confirmed }));
  const liveIds = ids.filter(id => !demo.some(variant => variant.id === id));
  if (!liveIds.length) return demo;
  if (!supabase) throw new Error("Catalog connection unavailable");
  const variants: CartAvailability[] = [...demo];
  for (let i = 0; i < liveIds.length; i += 50) {
    const { data, error } = await supabase.from("product_variants")
      .select("id,stock,price_bdt,stock_confirmed,products!inner(is_active)")
      .in("id", liveIds.slice(i, i + 50)).eq("products.is_active", true).abortSignal(signal);
    if (error) throw error;
    variants.push(...(data ?? []));
  }
  return variants;
}

export function useCartAvailability() {
  const cart = useShopping(state => state.cart);
  const demo = useCatalogSource(state => state.demo);
  const ids = useMemo(() => cart.map(item => item.variantId).sort(), [cart]);
  const [notice, setNotice] = useState("");
  const query = useQuery({
    queryKey: ["cart", "availability", ids],
    queryFn: ({signal}) => fetchAvailability(ids, signal),
    enabled: ids.length > 0,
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
      return !variant || variant.stock_confirmed === false || variant.stock < item.quantity || variant.price_bdt !== item.unitPrice;
    });
    if (changed) setNotice("Availability or prices changed. Your cart has been updated.");
    useShopping.getState().updateAvailability(ids, query.data);
  }, [query.data, ids]);
  return { checking: query.isFetching, failed: query.isError, connected: demo || !!supabase, notice, retry: query.refetch };
}

