import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight, CircleAlert, Layers, Shirt, ShoppingBag, Sparkles, Star } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { CatalogConfigurationError, formatBdt, imageUrl, productRating, type CatalogProduct, type Category } from "./catalog-data";

export function DataError({ error, retry }: { error: unknown; retry: () => void }) {
  const config = error instanceof CatalogConfigurationError;
  return <div className="catalog-state" role="alert">
    <CircleAlert size={24} />
    <h3>{config ? "Storefront setup needed" : "Couldn’t load this section"}</h3>
    <p>{config ? error.message : "Please check your connection and try again."}</p>
    {!config && <Button variant="outline" onClick={retry}>Try again</Button>}
  </div>;
}
export function EmptyCatalog({ title, children }: { title: string; children: ReactNode }) {
  return <div className="catalog-state"><ShoppingBag size={25} /><h3>{title}</h3><p>{children}</p></div>;
}
export function ProductSkeletons({ count = 4 }: { count?: number }) {
  return <div className="product-grid" role="status" aria-label="Loading products">
    {Array.from({length: count}, (_, i) => <div className="product-skeleton" key={i}>
      <Skeleton className="aspect-[4/5] w-full" /><Skeleton className="mt-3 h-4 w-2/3" /><Skeleton className="mt-2 h-3 w-1/3" />
    </div>)}
  </div>;
}
export function ProductIllustration({ category }: { category?: string }) {
  const shapes: Record<string, string> = {
    tops: "M58 34 28 51 12 88 37 99 48 78 48 162 132 162 132 78 143 99 168 88 152 51 122 34 108 30 Q90 53 72 30 Z",
    bottoms: "M53 24 127 24 135 174 99 174 90 80 81 174 45 174 Z",
    outerwear: "M58 32 30 48 14 143 40 149 50 82 47 166 133 166 130 82 140 149 166 143 150 48 122 32 104 25 90 39 76 25 Z",
    dresses: "M70 23 78 23 80 42 Q90 52 100 42 L102 23 110 23 118 74 147 172 Q90 184 33 172 L62 74 Z",
    accessories: "M46 68 134 68 145 157 Q90 174 35 157 Z",
  };
  return <svg viewBox="0 0 180 200" aria-hidden="true" className="product-illustration">
    {category === "accessories" && <path d="M65 70 Q65 23 90 23 Q115 23 115 70" fill="none" stroke="currentColor" strokeWidth="5" />}
    <path d={shapes[category ?? ""] ?? shapes.tops} fill="currentColor" fillOpacity=".16" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
    {category === "outerwear" && <path d="M90 39v126M57 85h23v20H57zM100 85h23v20h-23z" fill="none" stroke="currentColor" />}
    {category === "bottoms" && <path d="M54 38h72M70 39l-5 24M110 39l5 24" stroke="currentColor" fill="none" />}
  </svg>;
}
export function ProductCard({ product, price }: { product: CatalogProduct; price?: number | null }) {
  const [failed, setFailed] = useState(false);
  const image = [...product.product_images].sort((a,b) => a.sort_order - b.sort_order)[0];
  const src = image && imageUrl(image.storage_path);
  const rating = productRating(product);
  const displayPrice = price ?? (product.product_variants.length ? Math.min(...product.product_variants.map(v => v.price_bdt)) : null);
  const available = product.product_variants.some(v => v.stock > 0);
  return <Link to={"/fitora/product/" + encodeURIComponent(product.slug)} className="product-card">
    <div className="product-image">
      {src && !failed ? <img src={src} alt={image.alt_text || product.name} loading="lazy" decoding="async" onError={() => setFailed(true)} /> :
        <div className="product-art"><ProductIllustration category={product.categories?.slug} /><span>{product.categories?.name ?? "Fitora"}</span></div>}
      {!available && <span className="product-tag">Out of stock</span>}
      <span className="product-arrow"><ArrowUpRight size={18} /></span>
    </div>
    <div className="product-card-info">
      <div className="product-category">{product.categories?.name ?? "Collection"}</div>
      <h3>{product.name}</h3>
      <div className="product-meta"><strong>{displayPrice === null ? "Price unavailable" : formatBdt(displayPrice)}</strong>
        {rating !== null && <span><Star size={14} fill="currentColor" /> {rating.toFixed(1)}</span>}
      </div>
    </div>
  </Link>;
}
const categoryIcons = [Shirt, Layers, ShoppingBag, Sparkles];
export function CategoryTile({ category, index, cover }: { category: Category; index: number; cover?: CatalogProduct }) {
  const [imageFailed, setImageFailed] = useState(false);
  const Icon = categoryIcons[index % categoryIcons.length];
  const image = cover && [...cover.product_images].sort((a,b) => a.sort_order - b.sort_order)[0];
  const src = image && imageUrl(image.storage_path);
  return <Link className={`category-tile category-feature category-tone-${index % 4}`} to={`/fitora/shop?category=${encodeURIComponent(category.slug)}`}>
    <div className="category-feature-image">
      {src && !imageFailed ? <img src={src} alt="" loading="lazy" decoding="async" onError={() => setImageFailed(true)} /> : <Icon size={64} strokeWidth={1} aria-hidden="true" />}
    </div>
    <div className="category-feature-copy"><span>{category.name}</span><span className="category-shop-link">Shop now <ArrowRight size={15} /></span></div>
  </Link>;
}

