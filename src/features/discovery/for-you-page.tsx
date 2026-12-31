import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Sparkles } from "lucide-react";
import { useAuth } from "@/features/auth/auth-context";
import { isDemoCatalog } from "@/features/catalog/catalog-source";
import { supabase } from "@/lib/supabase";
import { useShopping } from "@/stores/shopping";
import { useDiscovery } from "@/stores/discovery";
import { CatalogConfigurationError, fetchCatalog } from "@/features/catalog/catalog-data";
import { DataError, EmptyCatalog, ProductCard, ProductSkeletons } from "@/features/catalog/catalog-components";
import { fetchOrderPreferences } from "./discovery-data";
import { recommend, type Preference } from "./recommendations";
import "@/features/catalog/catalog.css";
import "./discovery.css";

export function ForYouPage() {
  const wishlist = useShopping(state => state.wishlist);
  const views = useDiscovery(state => state.views);
  const { user, loading: authLoading } = useAuth();
  const clearViews = useDiscovery(state => state.clearViews);
  const mode = useQuery({ queryKey: ["catalog", "demo-mode"], queryFn: isDemoCatalog, staleTime: Infinity });
  const catalog = useQuery({
    queryKey: ["catalog", "all"], queryFn: ({ signal }) => fetchCatalog(signal),
    staleTime: 60_000, retry: (count, error) => !(error instanceof CatalogConfigurationError) && count < 1,
  });
  const canLoadOrders = !authLoading && !!user && user.emailVerified && !!supabase && mode.isSuccess && !mode.data;
  const orders = useQuery({
    queryKey: ["discovery", "orders", user?.uid ?? null],
    queryFn: ({ signal }) => fetchOrderPreferences(signal),
    enabled: canLoadOrders,
    staleTime: 60_000,
    retry: 0,
  });
  const preferences = useMemo<Preference[]>(() => [
    ...wishlist.map(item => ({ productId: item.productId, color: item.color, price: item.price, source: "wishlist" as const })),
    ...(orders.data ?? []),
    ...views.map(item => ({ productId: item.productId, color: item.color, source: "view" as const })),
  ], [wishlist, orders.data, views]);
  const results = useMemo(() => recommend(catalog.data ?? [], preferences), [catalog.data, preferences]);
  const personalized = results.some(item => item.score > 0);
  return <div className="discovery-page">
    <div className="page-kicker">Fitora / Discover</div>
    <h1><Sparkles size={30} /> For you</h1>
    <p className="discovery-intro">Styles selected from your saved items, recent views and available order history.</p>
    <div className="discovery-toolbar">
      <Link to="/fitora/wishlist">View wishlist</Link>
      {!!views.length && <button onClick={clearViews}>Clear recent views</button>}
    </div>
    {orders.isError && <p role="status">Order history couldn’t be loaded. Recommendations still use your other preferences.</p>}
    {catalog.isPending ? <ProductSkeletons /> : catalog.isError ?
      <DataError error={catalog.error} retry={() => void catalog.refetch()} /> :
      !results.length ? <EmptyCatalog title="No suggestions yet">Explore the shop as new styles arrive.</EmptyCatalog> : <>
        <h2>{personalized ? "Recommended styles" : "Popular styles"}</h2>
        {!personalized && <p className="discovery-intro">Ranked by review count, then newest arrivals.</p>}
        <div className="product-grid">{results.slice(0, 24).map(({ product, reason }) => <div key={product.id}>
          <ProductCard product={product} />
          <p className="recommendation-reason">{reason}</p>
        </div>)}</div>
      </>}
  </div>;
}
