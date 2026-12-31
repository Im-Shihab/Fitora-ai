import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import { ChevronLeft, ChevronRight, SlidersHorizontal } from "lucide-react";
import { CatalogConfigurationError, fetchCatalog } from "./catalog-data";
import { DataError, EmptyCatalog, ProductCard, ProductSkeletons } from "./catalog-components";
import { filterProducts, matchingVariants, PAGE_SIZE, readFilters, sortOptions, writeFilters } from "./catalog-filters";
import "./catalog.css";

export function ShopPage() {
  const [params, setParams] = useSearchParams();
  const filters = useMemo(() => readFilters(params), [params]);
  const [open, setOpen] = useState(false);
  const [colorSearch, setColorSearch] = useState("");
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
    const brands = [...new Set(products.map(product => product.brand).filter(Boolean))].sort();
    return { categories: [...categories.entries()].sort((a,b) => a[1].localeCompare(b[1])), brands,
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
  function toggleFilter(key: "category" | "brand" | "size" | "color" | "rating", value: string) {
    const current = filters[key] ? filters[key].split(",").filter(Boolean) : [];
    const next = current.includes(value) ? current.filter(item => item !== value) : [...current, value];
    setParams(writeFilters({...filters, [key]: next.join(","), page: 1}));
  }
  function setPrice(key: "min" | "max", value: string) {
    const next = {...filters, [key]: value, page: 1};
    setParams(writeFilters(next));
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
        <div id="filter-form" className="filter-form">
          <div className="filter-title"><h2>Filters</h2><Link to="/fitora/shop">Clear all</Link></div>
          <label className="stock-filter"><input type="checkbox" checked={filters.inStock} onChange={e => setParams(writeFilters({...filters, inStock: e.target.checked, page: 1}))} /> In stock only</label>
          <fieldset className="chip-filter"><legend>Category</legend><div className="filter-chips">
            {options.categories.map(([slug,name]) => <button type="button" key={slug} className="filter-chip" aria-pressed={filters.category.split(",").includes(slug)} onClick={() => toggleFilter("category", slug)}>{name}</button>)}
          </div></fieldset>
          <fieldset className="chip-filter"><legend>Collection</legend><div className="filter-chips">
            {options.brands.map(brand => <button type="button" key={brand} className="filter-chip" aria-pressed={filters.brand.toLowerCase() === brand.toLowerCase()} onClick={() => setParams(writeFilters({...filters, brand: filters.brand === brand ? "" : brand, page: 1}))}>{brand}</button>)}
          </div></fieldset>
          <fieldset className="chip-filter"><legend>Size</legend><div className="filter-chips">
            {unique(options.sizes, filters.size).map(value => <button type="button" key={value} className="filter-chip" aria-pressed={filters.size.split(",").includes(value)} onClick={() => toggleFilter("size", value)}>{value}</button>)}
          </div></fieldset>
          <fieldset className="chip-filter"><legend>Color</legend><div className="filter-chips">
            <input className="color-search" type="search" value={colorSearch} onChange={event=>setColorSearch(event.target.value)} placeholder="Find a color" aria-label="Find a color" />
            {unique(options.colors, filters.color).filter(value=>value.toLowerCase().includes(colorSearch.toLowerCase())).map((value,index) => <button type="button" key={value} className="filter-chip color-chip" aria-pressed={filters.color.split(",").includes(value)} onClick={() => toggleFilter("color", value)}><i style={{backgroundColor: ["#733249","#d4c2ad","#282727","#405a7b","#e5ded5","#81735b"][index % 6]}} />{value}</button>)}
          </div></fieldset>
          <fieldset><legend>Price (BDT)</legend><div className="price-fields">
            <input type="number" min="0" step="0.01" value={filters.min} onChange={e => setPrice("min", e.target.value)} placeholder="Min" aria-label="Minimum price in BDT" />
            <input type="number" min="0" step="0.01" value={filters.max} onChange={e => setPrice("max", e.target.value)} placeholder="Max" aria-label="Maximum price in BDT" />
          </div></fieldset>
          <fieldset className="chip-filter"><legend>Rating</legend><div className="filter-chips">
            {[5,4,3,2,1].map(n => <button type="button" key={n} className="filter-chip" aria-pressed={filters.rating.split(",").includes(String(n))} onClick={() => toggleFilter("rating", String(n))}>{n}★ & up</button>)}
          </div></fieldset>
        </div>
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

