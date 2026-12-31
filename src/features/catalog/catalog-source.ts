import { create } from "zustand";
import { supabase } from "@/lib/supabase";

export const useCatalogSource = create<{ demo: boolean; setDemo: (demo: boolean) => void }>(set => ({
  demo: false, setDemo: demo => set({ demo }),
}));

let source: Promise<boolean> | undefined;
// Only development uses sample data when the configured catalog is unavailable.
export function isDemoCatalog(): Promise<boolean> {
  if (!import.meta.env.DEV) return Promise.resolve(false);
  if (!source) source = (async () => {
    let demo = !supabase;
    if (supabase) {
      try {
        const signal = AbortSignal.timeout(2000);
        const [products, categories] = await Promise.all([
          supabase.from("products").select("id,model_path,product_variants(price_bdt),product_reviews(rating)").limit(1).abortSignal(signal),
          supabase.from("categories").select("id,is_active").limit(1).abortSignal(signal),
        ]);
        demo = !!(products.error || categories.error);
      } catch { demo = true; }
    }
    useCatalogSource.getState().setDemo(demo);
    return demo;
  })();
  return source;
}
