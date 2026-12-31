import { useQuery } from "@tanstack/react-query";
import { Navigate, useParams } from "react-router-dom";
import { CatalogConfigurationError, fetchCategories } from "./catalog-data";
import { CategoryTile, DataError, EmptyCatalog } from "./catalog-components";
import "./catalog.css";

export function CategoriesPage({ redirectToShop = false }: { redirectToShop?: boolean }) {
  const { slug } = useParams();
  const categories = useQuery({
    queryKey: ["catalog", "categories"],
    queryFn: ({signal}) => fetchCategories(signal),
    enabled: !redirectToShop,
    staleTime: 60_000,
    retry: (count, error) => !(error instanceof CatalogConfigurationError) && count < 1,
  });
  if (redirectToShop) return <Navigate replace to={"/fitora/shop?" + new URLSearchParams({category: slug ?? ""})} />;
  const womenCategories = categories.data?.filter(category => !category.slug.startsWith("mens-") && category.slug !== "panjabi-waistcoats") ?? [];
  return <div className="catalog-home">
    <div className="shop-heading"><div className="page-kicker">Fitora / Browse</div><h1>Categories</h1><p>Explore the collection by category.</p></div>
    {categories.isPending ? <div className="category-grid" role="status" aria-label="Loading categories">{Array.from({length:4},(_,i) => <div key={i} className="category-placeholder" />)}</div> :
     categories.isError ? <DataError error={categories.error} retry={() => void categories.refetch()} /> :
     !womenCategories.length ? <EmptyCatalog title="No categories yet">Categories will appear here when the catalog is ready.</EmptyCatalog> :
     <div className="category-grid">{womenCategories.map((category,index) => <CategoryTile key={category.id} category={category} index={index} />)}</div>}
  </div>;
}
