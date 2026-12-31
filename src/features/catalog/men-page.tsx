import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { ArrowRight, Sparkles } from "lucide-react";
import { CatalogConfigurationError, fetchCatalog, imageUrl } from "./catalog-data";
import { CategoryTile, DataError, EmptyCatalog, ProductCard, ProductSkeletons } from "./catalog-components";
import "./catalog.css";

const categoryOrder = ["mens-shirts", "mens-polos-t-shirts", "mens-jackets-hoodies", "mens-bottoms", "panjabi-waistcoats"];
const retry = (count: number, error: Error) => !(error instanceof CatalogConfigurationError) && count < 1;

export function MenPage() {
  const catalog = useQuery({ queryKey: ["catalog", "all"], queryFn: ({ signal }) => fetchCatalog(signal), staleTime: 60_000, retry });
  const products = useMemo(() => (catalog.data ?? []).filter(product => product.brand === "Taaga Man"), [catalog.data]);
  const categories = useMemo(() => [...new Map(products.flatMap(product => product.categories ? [[product.categories.slug, product.categories] as const] : [])).values()]
    .sort((a, b) => categoryOrder.indexOf(a.slug) - categoryOrder.indexOf(b.slug)), [products]);
  const heroProduct = products.find(product => product.product_images.length);
  const heroImg = heroProduct && [...heroProduct.product_images].sort((a, b) => a.sort_order - b.sort_order)[0];
  const heroSrc = heroImg && imageUrl(heroImg.storage_path);
  return <div className="men-landing">
    <section className="men-hero">
      <div className="men-hero-copy">
        <span className="page-kicker">Fitora / Men</span>
        <h1>Everyday, <em>well considered.</em></h1>
        <p>Modern essentials, familiar craft, and pieces made to move with you.</p>
        <div className="catalog-hero-actions">
          <Link className="home-cta" to="/fitora/shop?brand=Taaga+Man">Shop the men’s collection <ArrowRight size={16} /></Link>
          <Link className="hero-secondary-link" to="/fitora/try-on"><Sparkles size={15} aria-hidden="true" /> Virtual Try-On <span className="beta-pill">Coming soon</span></Link>
        </div>
      </div>
      {heroSrc ? (
        <div className="men-hero-photo"><img src={heroSrc} alt={heroImg.alt_text || heroProduct.name} /></div>
      ) : (
        <span className="men-hero-mark" aria-hidden="true">M</span>
      )}
    </section>
    <section className="catalog-section"><div className="catalog-section-heading"><div><span className="page-kicker">Made for your day</span><h2>Shop by category</h2></div><Link className="catalog-text-link" to="/fitora/shop?brand=Taaga+Man">View all <ArrowRight size={15} /></Link></div>
      {catalog.isPending ? <div className="category-grid men-category-grid" role="status" aria-label="Loading men’s categories">{Array.from({ length: 5 }, (_, i) => <div key={i} className="category-placeholder" />)}</div> : catalog.isError ? <DataError error={catalog.error} retry={() => void catalog.refetch()} /> : !categories.length ? <EmptyCatalog title="Men’s collection is getting ready">The men’s collection will appear when its catalog data is connected.</EmptyCatalog> : <div className="category-grid category-feature-grid men-category-grid">{categories.map((category, index) => <CategoryTile key={category.id} category={{ ...category, name: category.name.replace(/^Men’s /, "") }} index={index} cover={products.find(product => product.categories?.id === category.id && product.product_images.length)} />)}</div>}
    </section>
    <section className="catalog-section"><div className="catalog-section-heading"><div><span className="page-kicker">Taaga Man</span><h2>Explore the edit</h2></div><Link className="catalog-text-link" to="/fitora/shop?brand=Taaga+Man">Shop all men <ArrowRight size={15} /></Link></div>
      {catalog.isPending ? <ProductSkeletons count={4} /> : catalog.isError ? <DataError error={catalog.error} retry={() => void catalog.refetch()} /> : !products.length ? <EmptyCatalog title="No men’s items yet">New pieces will appear here once they’re added to the catalog.</EmptyCatalog> : <div className="product-grid">{products.slice(0, 8).map(product => <ProductCard key={product.id} product={product} />)}</div>}
    </section>
  </div>;
}
