import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { ArrowRight, Sparkles } from "lucide-react";
import { CatalogConfigurationError, fetchCategories, fetchCatalog, imageUrl, type CatalogProduct } from "./catalog-data";
import { fetchPublicHomepageSections } from "@/features/cms/cms-data";
import { CategoryTile, DataError, EmptyCatalog, ProductCard, ProductSkeletons } from "./catalog-components";
import "./catalog.css";

function pickArrivals(products: CatalogProduct[], brand: string, limit: number) {
  return products
    .filter(product => product.brand === brand)
    .sort((a, b) =>
      Number(b.product_variants.some(v => v.stock_confirmed && v.stock > 0)) -
      Number(a.product_variants.some(v => v.stock_confirmed && v.stock > 0)),
    )
    .slice(0, limit);
}

export function HomePage() {
  const retry = (count: number, error: Error) => !(error instanceof CatalogConfigurationError) && count < 1;
  const categories = useQuery({ queryKey: ["catalog", "categories"], queryFn: ({ signal }) => fetchCategories(signal), retry, staleTime: 60_000 });
  const catalog = useQuery({ queryKey: ["catalog", "all"], queryFn: ({ signal }) => fetchCatalog(signal), retry, staleTime: 60_000 });
  const cmsSections = useQuery({ queryKey: ["cms", "homepage-sections"], queryFn: ({ signal }) => fetchPublicHomepageSections(signal), staleTime: 120_000, retry: 0 });
  const hero = cmsSections.data?.find(s => s.section_key === "hero" || s.section_type === "hero");
  const heroImage = hero?.image_path ? (hero.image_path.startsWith("/") ? hero.image_path : (imageUrl(hero.image_path) ?? "/fitora-virtual-fitting-studio.png")) : "/fitora-virtual-fitting-studio.png";
  const promoSections = (cmsSections.data ?? []).filter(s => s.section_type === "promo" || s.section_type === "editorial");
  // Reuse the single cached catalog response instead of firing 3 separate product queries.
  const arrivals = useMemo(() => pickArrivals(catalog.data ?? [], "Taaga", 8), [catalog.data]);
  const menArrivals = useMemo(() => pickArrivals(catalog.data ?? [], "Taaga Man", 4), [catalog.data]);
  const featuredIds = useMemo(() => new Set([...arrivals, ...menArrivals].map(p => p.id)), [arrivals, menArrivals]);
  const categoryOrder = ["coats-and-jackets", "coordinated-sets", "dresses", "maternity", "skirts-and-pants", "tops", "tunics"];
  const orderedCategories = categories.data ? [...categories.data].filter(category => categoryOrder.includes(category.slug)).sort((a, b) => {
    const rankA = categoryOrder.indexOf(a.slug);
    const rankB = categoryOrder.indexOf(b.slug);
    return (rankA < 0 ? categoryOrder.length : rankA) - (rankB < 0 ? categoryOrder.length : rankB) || a.name.localeCompare(b.name);
  }) : [];
  function coverFor(slug: string): CatalogProduct | undefined {
    const products = catalog.data?.filter(product => product.categories?.slug === slug && product.product_images.length) ?? [];
    const distinct = products.filter(product => !featuredIds.has(product.id));
    const pool = distinct.length ? distinct : products;
    const terms = slug === "coats-and-jackets" ? /coat|jacket|blazer|outer/i : slug === "skirts-and-pants" ? /pant|trouser|skirt/i : undefined;
    return pool.find(product => terms?.test(product.name)) ?? pool.find(product => product.product_variants.some(v => v.stock_confirmed && v.stock > 0)) ?? pool[0];
  }
  return <div className="catalog-home">
    <section className="catalog-hero">
      <div className="catalog-hero-copy">
        <div className="page-kicker">{hero?.subtitle || "A NEW SEASON, YOUR WAY"}</div>
        <h1>{hero?.title ? hero.title : <>Made for<br /><em>your moments.</em></>}</h1>
        <p>{hero?.body || "Thoughtful pieces, effortless style. Find the looks that feel like you."}</p>
        <div className="catalog-hero-actions">
          <Link to={hero?.cta_url || "/fitora/shop"} className="home-cta">{hero?.cta_label || "Shop the collection"} <ArrowRight size={18} /></Link>
          <Link to="/fitora/try-on" className="hero-secondary-link"><Sparkles size={15} aria-hidden="true" /> Virtual Try-On <span className="beta-pill">Coming soon</span></Link>
        </div>
      </div>
      <div className="catalog-hero-art"><img src={heroImage} alt="Two models in burgundy and oatmeal contemporary attire inside Fitora’s warm ivory studio" fetchPriority="high" /></div>
    </section>
    {promoSections.map(section => (
      <section key={section.id} className="catalog-section">
        <div className="catalog-section-heading">
          <div>
            {section.subtitle && <div className="page-kicker">{section.subtitle}</div>}
            <h2>{section.title}</h2>
            {section.body && <p className="mt-2 max-w-2xl text-muted">{section.body}</p>}
          </div>
          {section.cta_label && section.cta_url && <Link to={section.cta_url} className="catalog-text-link">{section.cta_label} <ArrowRight size={16} /></Link>}
        </div>
      </section>
    ))}
    <section className="catalog-section">
      <div className="catalog-section-heading"><div><div className="page-kicker">Find your feeling</div><h2>Explore the collection</h2></div>
        <Link to="/fitora/categories" className="catalog-text-link">All categories <ArrowRight size={16} /></Link>
      </div>
      {categories.isPending ? <div className="category-grid category-feature-grid home-category-grid" role="status" aria-label="Loading categories">{Array.from({ length: 7 }, (_, i) => <div key={i} className="category-placeholder" />)}</div> :
       categories.isError ? <DataError error={categories.error} retry={() => void categories.refetch()} /> :
       !categories.data.length ? <EmptyCatalog title="No categories yet">Categories will appear here when the catalog is ready.</EmptyCatalog> :
       <div className="category-grid category-feature-grid home-category-grid">{orderedCategories.map((category, index) => <CategoryTile key={category.id} category={category} index={index} cover={coverFor(category.slug)} />)}</div>}
    </section>
    <section className="catalog-section">
      <div className="catalog-section-heading"><div><div className="page-kicker">Just in</div><h2>New arrivals</h2></div>
        <Link to="/fitora/shop" className="catalog-text-link">View all <ArrowRight size={16} /></Link>
      </div>
      {catalog.isPending ? <ProductSkeletons count={4} /> :
       catalog.isError ? <DataError error={catalog.error} retry={() => void catalog.refetch()} /> :
       !arrivals.length ? <EmptyCatalog title="No arrivals yet">New products will appear here as the collection grows.</EmptyCatalog> :
       <div className="product-grid">{arrivals.map(product => <ProductCard key={product.id} product={product} />)}</div>}
    </section>
    <section className="catalog-section home-men-edit">
      <div className="home-men-intro"><div><div className="page-kicker">A considered edit</div><h2>For him, too.</h2><p>Modern Taaga Man essentials, chosen for everyday wear and the moments that matter.</p></div>
        <Link to="/fitora/men" className="catalog-text-link">Explore men <ArrowRight size={16} /></Link>
      </div>
      {catalog.isPending ? <ProductSkeletons count={4} /> : catalog.isError ? <DataError error={catalog.error} retry={() => void catalog.refetch()} /> : !menArrivals.length ? <EmptyCatalog title="The men’s edit is being prepared">Explore the dedicated men’s collection for new pieces.</EmptyCatalog> : <div className="product-grid">{menArrivals.map(product => <ProductCard key={product.id} product={product} />)}</div>}
    </section>
  </div>;
}
