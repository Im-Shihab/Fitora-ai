import { useQuery } from "@tanstack/react-query";
import { Navigate, useParams } from "react-router-dom";
import { CatalogConfigurationError, fetchCatalog, fetchCategories, type CatalogProduct } from "./catalog-data";
import { CategoryTile, DataError, EmptyCatalog } from "./catalog-components";
import "./catalog.css";

function coverForCategory(products: CatalogProduct[], slug: string): CatalogProduct | undefined {
  const matching = products.filter(product => product.categories?.slug === slug && product.product_images.length);
  const terms = slug === "coats-and-jackets"
    ? /coat|jacket|blazer|outer/i
    : slug === "skirts-and-pants"
      ? /pant|trouser|skirt/i
      : undefined;
  return matching.find(product => terms?.test(product.name))
    ?? matching.find(product => product.product_variants.some(v => v.stock_confirmed && v.stock > 0))
    ?? matching[0];
}

export function CategoriesPage({ redirectToShop = false }: { redirectToShop?: boolean }) {
  const { slug } = useParams();
  const retry = (count: number, error: Error) => !(error instanceof CatalogConfigurationError) && count < 1;
  const categories = useQuery({
    queryKey: ["catalog", "categories"],
    queryFn: ({ signal }) => fetchCategories(signal),
    enabled: !redirectToShop,
    staleTime: 60_000,
    retry,
  });
  const catalog = useQuery({
    queryKey: ["catalog", "all"],
    queryFn: ({ signal }) => fetchCatalog(signal),
    enabled: !redirectToShop,
    staleTime: 60_000,
    retry,
  });
  if (redirectToShop) return <Navigate replace to={"/fitora/shop?" + new URLSearchParams({ category: slug ?? "" })} />;
  const allCategories = [...(categories.data ?? [])].sort((a, b) => a.name.localeCompare(b.name));
  const products = catalog.data ?? [];
  return <div className="catalog-home">
    <div className="shop-heading">
      <div className="page-kicker">Fitora / Browse</div>
      <h1>Categories</h1>
      <p>Explore women’s and men’s pieces across every category in our collection.</p>
    </div>
    {categories.isPending ? <div className="category-grid category-feature-grid category-all-grid" role="status" aria-label="Loading categories">{Array.from({ length: 8 }, (_, i) => <div key={i} className="category-placeholder" />)}</div> :
     categories.isError ? <DataError error={categories.error} retry={() => void categories.refetch()} /> :
     !allCategories.length ? <EmptyCatalog title="No categories yet">Categories will appear here when the catalog is ready.</EmptyCatalog> :
     <div className="category-grid category-feature-grid category-all-grid">{allCategories.map((category, index) => (
       <CategoryTile key={category.id} category={category} index={index} cover={coverForCategory(products, category.slug)} />
     ))}</div>}
  </div>;
}
