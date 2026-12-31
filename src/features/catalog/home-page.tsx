import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { EditorialArt } from "@/features/styleguide/brand-art";
import { CatalogConfigurationError, fetchCategories, fetchNewArrivals } from "./catalog-data";
import { CategoryTile, DataError, EmptyCatalog, ProductCard, ProductSkeletons } from "./catalog-components";
import "./catalog.css";

export function HomePage() {
  const retry = (count: number, error: Error) => !(error instanceof CatalogConfigurationError) && count < 1;
  const categories = useQuery({ queryKey: ["catalog", "categories"], queryFn: ({signal}) => fetchCategories(signal), retry, staleTime: 60_000 });
  const arrivals = useQuery({ queryKey: ["catalog", "arrivals"], queryFn: ({signal}) => fetchNewArrivals(signal), retry, staleTime: 60_000 });
  return <div className="catalog-home">
    <section className="catalog-hero">
      <div className="catalog-hero-copy">
        <div className="page-kicker">FITORA / THE COLLECTION</div>
        <h1>Dress for<br /><em>your story.</em></h1>
        <p>Explore modern fashion for every day.</p>
        <Link to="/fitora/shop" className="home-cta">Shop the collection <ArrowRight size={18} /></Link>
      </div>
      <div className="catalog-hero-art" aria-hidden="true"><EditorialArt /></div>
    </section>
    <section className="catalog-section">
      <div className="catalog-section-heading"><div><div className="page-kicker">01 / Browse</div><h2>Shop by category</h2></div>
        <Link to="/fitora/shop" className="catalog-text-link">View shop <ArrowRight size={16} /></Link>
      </div>
      {categories.isPending ? <div className="category-grid" role="status" aria-label="Loading categories">{Array.from({length:4},(_,i) => <div key={i} className="category-placeholder" />)}</div> :
       categories.isError ? <DataError error={categories.error} retry={() => void categories.refetch()} /> :
       !categories.data.length ? <EmptyCatalog title="No categories yet">Categories will appear here when the catalog is ready.</EmptyCatalog> :
       <div className="category-grid">{categories.data.map((category,index) => <CategoryTile key={category.id} category={category} index={index} />)}</div>}
    </section>
    <section className="catalog-section">
      <div className="catalog-section-heading"><div><div className="page-kicker">02 / Collection</div><h2>New arrivals</h2></div>
        <Link to="/fitora/shop" className="catalog-text-link">View all <ArrowRight size={16} /></Link>
      </div>
      {arrivals.isPending ? <ProductSkeletons count={4} /> :
       arrivals.isError ? <DataError error={arrivals.error} retry={() => void arrivals.refetch()} /> :
       !arrivals.data.length ? <EmptyCatalog title="No arrivals yet">New products will appear here as the collection grows.</EmptyCatalog> :
       <div className="product-grid">{arrivals.data.map(product => <ProductCard key={product.id} product={product} />)}</div>}
    </section>
  </div>;
}

