import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import { ChevronLeft, ChevronRight, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CatalogConfigurationError, fetchCatalog } from "./catalog-data";
import { DataError, EmptyCatalog, ProductCard, ProductSkeletons } from "./catalog-components";
import { filterProducts, matchingVariants, PAGE_SIZE, readFilters, sortOptions, writeFilters } from "./catalog-filters";
import "./catalog.css";

export function ShopPage() {
  const [params, setParams] = useSearchParams();
  const filters = useMemo(() => readFilters(params), [params]);
  const [open, setOpen] = useState(false);
  const [formError, setFormError] = useState("");
  const catalog = useQuery({
    queryKey: ["catalog", "all"],
    queryFn: ({signal}) => fetchCatalog(signal),
    staleTime: 60_000,
    retry: (count, error) => !(error instanceof CatalogConfigurationError) && count < 1,
  });
  const products = catalog.data ?? [];
  const options = useMemo(() => {
    const categories = new Map<string, string>();
    const sizes = new Set<string>(), colors = new Set<string>();
    for (const product of products) {
      if (product.categories) categories.set(product.categories.slug, product.categories.name);
      for (const variant of product.product_variants) { sizes.add(variant.size); colors.add(variant.color); }
    }
    return { categories: [...categories.entries()].sort((a,b) => a[1].localeCompare(b[1])),
      sizes: [...sizes].sort(), colors: [...colors].sort() };
  }, [products]);
  const matched = useMemo(() => filterProducts(products, filters), [products, filters]);
  const pages = Math.max(1, Math.ceil(matched.length / PAGE_SIZE));
  const page = Math.min(filters.page, pages);
  useEffect(() => {
    if (catalog.isSuccess && filters.page > pages) {
      setParams(writeFilters({...filters, page: pages}), {replace: true});
    }
  }, [catalog.isSuccess, filters, pages, setParams]);
  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const next = new URLSearchParams();
    for (const key of ["q","category","size","color","min","max","rating"]) {
      const value = String(data.get(key) ?? "").trim();
      if (value) next.set(key, value);
    }
    const nextFilters = readFilters(next);
    if (nextFilters.min && nextFilters.max && Number(nextFilters.min) > Number(nextFilters.max)) {
      setFormError("Maximum price must be at least the minimum price.");
      return;
    }
    setFormError("");
    setParams(writeFilters({...nextFilters, sort: filters.sort, page: 1}));
    setOpen(false);
  }
  function pageUrl(number: number) { return "?" + writeFilters({...filters, page:number}).toString(); }
  function unique(values: string[], selected: string) {
    return selected && !values.includes(selected) ? [selected, ...values] : values;
  }
  return <div className="shop-page">
    <div className="shop-heading">
      <div className="page-kicker">Fitora / Collection</div>
      <h1>Shop the collection</h1>
      <p>Find your next look in the Fitora catalog.</p>
    </div>
    <div className="shop-layout">
      <aside className={"shop-filters" + (open ? " filters-open" : "")}>
        <button className="filter-toggle" type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="filter-form">
          <SlidersHorizontal size={18} /> Filters <span>{open ? "Close" : "Open"}</span>
        </button>
        <form id="filter-form" key={params.toString()} onSubmit={apply} className="filter-form">
          <div className="filter-title"><h2>Filters</h2><Link to="/fitora/shop" onClick={() => setFormError("")}>Clear all</Link></div>
          <label>Search<input name="q" type="search" defaultValue={filters.q} placeholder="Search products" maxLength={120} /></label>
          <label>Category<select name="category" defaultValue={filters.category}>
            <option value="">All categories</option>
            {filters.category && !options.categories.some(([slug]) => slug === filters.category) && <option value={filters.category}>{filters.category}</option>}
            {options.categories.map(([slug,name]) => <option key={slug} value={slug}>{name}</option>)}
          </select></label>
          <label>Size<select name="size" defaultValue={filters.size}><option value="">All sizes</option>
            {unique(options.sizes, filters.size).map(value => <option key={value}>{value}</option>)}
          </select></label>
          <label>Color<select name="color" defaultValue={filters.color}><option value="">All colors</option>
            {unique(options.colors, filters.color).map(value => <option key={value}>{value}</option>)}
          </select></label>
          <fieldset><legend>Price (BDT)</legend><div className="price-fields">
            <input name="min" type="number" min="0" step="0.01" defaultValue={filters.min} placeholder="Min" aria-label="Minimum price in BDT" />
            <input name="max" type="number" min="0" step="0.01" defaultValue={filters.max} placeholder="Max" aria-label="Maximum price in BDT" />
          </div></fieldset>
          <label>Rating<select name="rating" defaultValue={filters.rating}><option value="">Any rating</option>
            {[5,4,3,2,1].map(n => <option key={n} value={n}>{n} stars and up</option>)}
          </select></label>
          {formError && <p className="filter-error" role="alert">{formError}</p>}
          <Button type="submit">Apply filters</Button>
        </form>
      </aside>
      <section className="shop-results" aria-label="Catalog results">
        <div className="results-bar">
          <span role="status">{catalog.isSuccess ? `${matched.length} products` : "Collection"}</span>
          <label>Sort <select value={filters.sort} onChange={e => setParams(writeFilters({...filters, sort:e.target.value, page:1}))}>
            {sortOptions.map(([key,label]) => <option key={key} value={key}>{label}</option>)}
          </select></label>
        </div>
        {catalog.isPending ? <ProductSkeletons count={6} /> :
         catalog.isError ? <DataError error={catalog.error} retry={() => void catalog.refetch()} /> :
         !matched.length ? <div><EmptyCatalog title="No matching products">Try changing or clearing your filters.</EmptyCatalog>
           <Link className="catalog-text-link mt-4" to="/fitora/shop">Clear filters</Link></div> :
         <>
           <div className="product-grid shop-product-grid">
             {matched.slice((page-1)*PAGE_SIZE, page*PAGE_SIZE).map(product => {
               const variants = matchingVariants(product, filters);
               const price = variants.length ? Math.min(...variants.map(v => v.price_bdt)) : null;
               return <ProductCard key={product.id} product={product} price={price} />;
             })}
           </div>
           {pages > 1 && <nav className="pagination" aria-label="Catalog pages">
             {page > 1 && <Link to={pageUrl(page-1)} aria-label="Previous page"><ChevronLeft size={18} /></Link>}
             <span>Page {page} of {pages}</span>
             {page < pages && <Link to={pageUrl(page+1)} aria-label="Next page"><ChevronRight size={18} /></Link>}
           </nav>}
         </>}
      </section>
    </div>
  </div>;
}

