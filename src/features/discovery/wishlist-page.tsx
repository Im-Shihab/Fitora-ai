import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Heart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/features/auth/auth-context";
import { useShopping } from "@/stores/shopping";
import { fetchProductsByIds } from "@/features/catalog/catalog-data";
import { DataError, EmptyCatalog, ProductCard, ProductSkeletons } from "@/features/catalog/catalog-components";
import "@/features/catalog/catalog.css";
import "./discovery.css";

export function WishlistPage() {
  const { user } = useAuth();
  const { wishlist, toggleWishlist } = useShopping();
  const ids = wishlist.map(item => item.productId).sort();
  const products = useQuery({
    queryKey: ["wishlist", "products", ids], queryFn: ({signal}) => fetchProductsByIds(ids, signal),
    enabled: ids.length > 0, staleTime: 60_000, retry: 0,
  });
  const byId = new Map(products.data?.map(product => [product.id, product]));
  return <div className="discovery-page">
    <div className="page-kicker">Fitora / Saved items</div>
    <h1><Heart size={30} /> Wishlist</h1>
    <p className="discovery-intro">{user?.emailVerified ? "Your saved styles sync with your Fitora account." : "Your saved styles are stored on this device until you sign in."}</p>
    <div className="discovery-toolbar"><Link to="/fitora/shop">Explore the shop</Link><Link to="/fitora/for-you">For you</Link></div>
    {!wishlist.length ? <EmptyCatalog
      title="Your wishlist is empty"
      icon={<Heart size={25} aria-hidden="true" />}
      action={<Button asChild><Link to="/fitora/shop">Explore the collection</Link></Button>}
    >Save styles from any product page to keep them handy here.</EmptyCatalog> :
      products.isPending ? <ProductSkeletons /> : <>
        {products.isError && <DataError error={products.error} retry={() => void products.refetch()} />}
        <div className="product-grid">{wishlist.map(item => {
          const product = byId.get(item.productId);
          return <article key={item.productId}>
            {product ? <ProductCard product={product} /> :
              <p className="recommendation-reason"><strong>{item.name}</strong> · {products.isError ? "Details unavailable" : "Style unavailable"}</p>}
            <Button variant="outline" size="sm" onClick={() => toggleWishlist(item)} aria-label={`Remove ${item.name} from wishlist`}>Remove</Button>
          </article>;
        })}</div>
      </>}
  </div>;
}
