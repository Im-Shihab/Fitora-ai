import { useEffect, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowUpRight, ChevronLeft, ChevronRight, Heart, Minus, Plus, ShoppingBag, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { useAuth } from "@/features/auth/auth-context";
import { recordProductViewRemote } from "@/features/discovery/discovery-data";
import { TryOnSection } from "@/features/try-on/try-on-section";
import { ProductMedia } from "@/features/product-viewer/product-media";
import { useCartDrawer, useShopping, type SavedProduct } from "@/stores/shopping";
import { useDiscovery } from "@/stores/discovery";
import { CatalogConfigurationError, fetchProduct, fetchRelated, fetchReviews, formatBdtWhole, imageUrl, submitProductReview, type ProductDetail } from "./catalog-data";
import { compareSizes } from "./catalog-filters";
import { DataError, EmptyCatalog, ProductCard, ProductIllustration, ProductSkeletons } from "./catalog-components";
import "./product-page.css";
import "./catalog.css";

const retry = (count: number, error: Error) => !(error instanceof CatalogConfigurationError) && count < 1;

function Gallery({ product }: { product: ProductDetail }) {
  const images = [...product.product_images].sort((a,b) => a.sort_order - b.sort_order);
  const [index, setIndex] = useState(0);
  const [failed, setFailed] = useState<string[]>([]);
  const image = images[index];
  const src = image && imageUrl(image.storage_path);
  const showImage = !!src && !failed.includes(image.storage_path);
  return <div className="detail-gallery" aria-label="Product gallery">
    <div className="gallery-main">
      {showImage ? <img src={src} alt={image.alt_text || product.name} onError={() => setFailed(current => [...current, image.storage_path])} /> :
        <div className="gallery-fallback"><ProductIllustration category={product.categories?.slug} /><span>Image unavailable</span></div>}
      {images.length > 1 && <div className="gallery-controls">
        <button aria-label="Previous image" onClick={() => setIndex((index + images.length - 1) % images.length)}><ChevronLeft size={20} /></button>
        <button aria-label="Next image" onClick={() => setIndex((index + 1) % images.length)}><ChevronRight size={20} /></button>
      </div>}
    </div>
    {images.length > 1 && <div className="gallery-thumbs">
      {images.map((item, i) => <button key={item.storage_path + i} aria-label={`Show image ${i+1}`} aria-pressed={i === index} onClick={() => setIndex(i)}>
        {failed.includes(item.storage_path) ? i + 1 : <img src={imageUrl(item.storage_path)} alt="" loading="lazy" />}
      </button>)}
    </div>}
  </div>;
}

function Reviews({ productId }: { productId: string }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [rating, setRating] = useState(5);
  const [body, setBody] = useState("");
  const [formMessage, setFormMessage] = useState("");
  const reviews = useQuery({ queryKey: ["catalog", "reviews", productId], queryFn: ({ signal }) => fetchReviews(productId, signal), retry, staleTime: 60_000 });
  const submit = useMutation({
    mutationFn: () => submitProductReview(productId, rating, body),
    onSuccess: () => {
      setBody("");
      setFormMessage("Your review has been saved.");
      void queryClient.invalidateQueries({ queryKey: ["catalog", "reviews", productId] });
      void queryClient.invalidateQueries({ queryKey: ["catalog"] });
    },
    onError: error => setFormMessage(error instanceof Error ? error.message : "Could not save your review."),
  });
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormMessage("");
    submit.mutate();
  }
  const average = reviews.data?.length ? reviews.data.reduce((sum, r) => sum + r.rating, 0) / reviews.data.length : null;
  return <section className="detail-section">
    <div className="detail-section-heading"><div className="page-kicker">Customer feedback</div><h2>Ratings & reviews</h2></div>
    {user && user.emailVerified ? <form className="review-card mb-6 space-y-3" onSubmit={onSubmit}>
      <strong>Write or update your review</strong>
      <label className="block text-sm">Rating{" "}
        <select value={rating} onChange={event => setRating(Number(event.target.value))}>
          {[5, 4, 3, 2, 1].map(value => <option key={value} value={value}>{value} star{value === 1 ? "" : "s"}</option>)}
        </select>
      </label>
      <label className="block text-sm">Comment (optional)
        <textarea className="mt-1 w-full rounded-md border border-border bg-transparent p-2" rows={3} maxLength={2000} value={body} onChange={event => setBody(event.target.value)} placeholder="Share fit, fabric, or quality feedback…" />
      </label>
      <Button type="submit" size="sm" disabled={submit.isPending}>{submit.isPending ? "Saving…" : "Save review"}</Button>
      {formMessage && <p className="review-note" role="status">{formMessage}</p>}
    </form> : <p className="review-note mb-6"><Link to="/fitora/login">Sign in</Link> with a verified account to leave a review.</p>}
    {reviews.isPending ? <Skeleton className="h-24 w-full" /> :
     reviews.isError ? <DataError error={reviews.error} retry={() => void reviews.refetch()} /> :
     !reviews.data.length ? <EmptyCatalog title="No reviews yet">Customer reviews will appear here when available.</EmptyCatalog> :
     <>
       <div className="review-summary"><Star size={20} fill="currentColor" /> <strong>{average?.toFixed(1)}</strong> / 5 · {reviews.data.length} reviews</div>
       <div className="review-list">{reviews.data.map(review => <article key={review.id} className="review-card">
         <div className="review-stars" aria-label={`${review.rating} out of 5 stars`}>
           {Array.from({ length: 5 }, (_, i) => <Star key={i} size={15} fill={i < review.rating ? "currentColor" : "none"} />)}
         </div>
         <strong>{review.verified_purchase ? "Verified purchase" : "Customer review"}</strong>
         {review.body && <p>{review.body}</p>}
       </article>)}</div>
     </>}
  </section>;
}

function attributeLabel(value: string) {
  const known: Record<string,string> = { cut_fit: "Cut / Fit", collar_neck: "Collar / Neck", care: "Care", colour: "Color", color: "Color", fabric: "Fabric", sleeve: "Sleeve" };
  return known[value.toLowerCase()] ?? value.replace(/[_-]+/g, " ").replace(/\b\w/g, letter => letter.toUpperCase());
}

function Related({ product }: { product: ProductDetail }) {
  const categoryId = product.categories?.id;
  const related = useQuery({
    queryKey: ["catalog", "related", product.id, categoryId],
    queryFn: ({signal}) => fetchRelated(categoryId!, product.id, signal),
    enabled: !!categoryId, retry, staleTime: 60_000,
  });
  if (!categoryId) return null;
  return <section className="detail-section">
    <div className="detail-section-heading"><div className="page-kicker">More from the collection</div><h2>Related products</h2></div>
    {related.isPending ? <ProductSkeletons /> :
     related.isError ? <DataError error={related.error} retry={() => void related.refetch()} /> :
     !related.data.length ? <EmptyCatalog title="No related products">Explore the shop for more styles.</EmptyCatalog> :
     <div className="product-grid">{related.data.map(item => <ProductCard key={item.id} product={item} />)}</div>}
  </section>;
}

function ProductContent({ product }: { product: ProductDetail }) {
  const variants = product.product_variants;
  const initial = variants.find(v => v.stock_confirmed && v.stock > 0) ?? variants[0];
  const [variantId, setVariantId] = useState(initial?.id ?? "");
  const [quantity, setQuantity] = useState(1);
  const variant = variants.find(v => v.id === variantId);
  const { user } = useAuth();
  const recordView = useDiscovery(state => state.recordView);
  useEffect(() => {
    recordView(product.id, variant?.color);
  }, [recordView, product.id, variant?.color]);
  useEffect(() => {
    if (user?.emailVerified) void recordProductViewRemote(product.id).catch(() => undefined);
  }, [user?.uid, user?.emailVerified, product.id]);
  const colors = [...new Set(variants.map(v => v.color))];
  const sizes = [...new Set(variants.map(v => v.size))].sort(compareSizes);
  const displaySizes = sizes.filter(size => size.trim().toLowerCase() !== "unspecified");
  const { wishlist, toggleWishlist, addCart } = useShopping();
  const saved = wishlist.some(item => item.productId === product.id);
  const toast = useToast();
  const imagePath = [...product.product_images].sort((a,b) => a.sort_order - b.sort_order)[0]?.storage_path;
  const savedProduct: SavedProduct = {
    productId: product.id, slug: product.slug, name: product.name,
    price: variant?.price_bdt ?? null, imagePath, color: variant?.color,
  };
  function chooseColor(color: string) {
    const options = variants.filter(v => v.color === color);
    const next = options.find(v => v.size === variant?.size && v.stock_confirmed && v.stock > 0) ??
      options.find(v => v.stock_confirmed && v.stock > 0) ?? options[0];
    if (next) { setVariantId(next.id); setQuantity(1); }
  }
  function add() {
    if (!variant || variant.stock < 1) return;
    const ok = addCart({ ...savedProduct, variantId: variant.id, size: variant.size, color: variant.color,
      unitPrice: variant.price_bdt, stock: variant.stock, quantity });
    if (ok) useCartDrawer.getState().setOpen(true);
    else toast({title:"Stock limit reached", description:"Your cart already contains the available quantity."});
  }
  return <>
    <div className="detail-breadcrumb"><Link to="/fitora/shop"><ArrowLeft size={16} /> Back to shop</Link><span>{product.categories?.name}</span></div>
    <div className="detail-layout">
      <ProductMedia modelPath={product.model_path} gallery={<Gallery product={product} />} />
      <div className="detail-info">
        <div className="page-kicker">{product.categories?.name ?? "Fitora collection"}</div>
        <h1>{product.name}</h1>
        <div className="detail-price">{variant ? formatBdtWhole(variant.price_bdt) : "Price unavailable"}</div>
        <p className="detail-description">{product.description}</p>
        <div className="detail-options">
          <fieldset><legend>Color {variant && <span>· {variant.color}</span>}</legend>
            <div className="option-row">{colors.map(color => <button key={color} type="button" aria-pressed={variant?.color === color} onClick={() => chooseColor(color)}>{color}</button>)}</div>
          </fieldset>
          <fieldset><legend>{variant?.size==="Unspecified"?"Size information":"Size"} {variant&&variant.size!=="Unspecified"&&<span>· {variant.size}</span>}</legend>
            {variant?.size==="Unspecified"?<p className="text-sm text-muted">Size options were not specified for this item.</p>:<div className="option-row">{sizes.map(size => {
              const option = variants.find(v => v.size === size && v.color === variant?.color);
              return <button key={size} type="button" disabled={!option} aria-pressed={variant?.size === size} onClick={() => { if (option) {setVariantId(option.id); setQuantity(1);} }}>{size}</button>;
            })}</div>}
          </fieldset>
          <Modal trigger={<button className="size-guide-link">Size guide</button>} title="Size guide" description="Check the available sizes for this style.">
            <p className="text-sm text-muted">Available sizes: {displaySizes.join(", ") || "One size / not specified"}.</p>
            <p className="mt-3 text-sm text-muted">Exact garment measurements have not been supplied for this product. Compare against a similar piece you wear comfortably before choosing your size.</p>
          </Modal>
        </div>
        <div className="stock-status" role="status">{!variant ? "No variants available" : !variant.stock_confirmed || variant.stock < 1 ? "Out of stock" : `In stock · ${variant.stock} available`}</div>
        <div className="purchase-actions">
          <div className="quantity-control" aria-label="Quantity">
            <button aria-label="Decrease quantity" disabled={quantity <= 1} onClick={() => setQuantity(q => q-1)}><Minus size={16} /></button>
            <span aria-live="polite">{quantity}</span>
            <button aria-label="Increase quantity" disabled={!variant || !variant.stock_confirmed || quantity >= variant.stock} onClick={() => setQuantity(q => q+1)}><Plus size={16} /></button>
          </div>
          <Button className="add-cart-button" disabled={!variant || !variant.stock_confirmed || variant.stock < 1} onClick={add}><ShoppingBag size={18} /> Add to bag</Button>
          <Button variant="outline" className="wishlist-button" aria-label={saved ? "Remove from wishlist" : "Add to wishlist"} aria-pressed={saved}
            onClick={() => {toggleWishlist(savedProduct); toast({title:saved ? "Removed from wishlist" : "Saved to wishlist", description:product.name});}}>
            <Heart size={19} fill={saved ? "currentColor" : "none"} />
          </Button>
        </div>
        <div className="detail-try-on-row">
          <TryOnSection productId={product.id} color={variant?.color ?? ""} />
        </div>
        <div className="detail-support-row">
          <Link className="catalog-text-link" to={`/fitora/account/messages?product=${encodeURIComponent(product.id)}`}>Ask about this product</Link>
        </div>
        <p className="local-shopping-note">{user?.emailVerified ? "Shopping bag and wishlist sync with your Fitora account." : "Shopping bag and wishlist are saved on this device until you sign in."}</p>
        {(Object.keys(product.attributes).length > 0 || product.source_url) && <section className="product-source-specs" aria-label="Product specifications">
          <h2>Product details {product.specs_verified ? "· Verified" : "· Listing data"}</h2>
          {Object.keys(product.attributes).length > 0 && <dl>{Object.entries(product.attributes).map(([label,value])=><div key={label}><dt>{attributeLabel(label)}</dt><dd>{value}</dd></div>)}</dl>}
          {product.source_url && <p className="local-shopping-note source-listing source-attribution">
            <a href={product.source_url} target="_blank" rel="noreferrer">Source listing reference <ArrowUpRight size={13} /></a><span>Partner catalog attribution (opens in a new tab).</span>
          </p>}
        </section>}
      </div>
    </div>
    <Reviews productId={product.id} />
    <Related product={product} />
  </>;
}

export function ProductPage() {
  const { slug = "" } = useParams();
  const product = useQuery({ queryKey: ["catalog", "product", slug], queryFn: ({signal}) => fetchProduct(slug, signal), enabled: !!slug, retry, staleTime: 60_000 });
  if (product.isPending) return <div className="detail-layout" role="status" aria-label="Loading product">
    <Skeleton className="aspect-[3/4] w-full" /><div className="space-y-4"><Skeleton className="h-10 w-3/4" /><Skeleton className="h-5 w-1/3" /><Skeleton className="h-24 w-full" /></div>
  </div>;
  if (product.isError) return <DataError error={product.error} retry={() => void product.refetch()} />;
  if (!product.data) return <div><EmptyCatalog title="Product not found">This style may no longer be available.</EmptyCatalog><Link className="catalog-text-link mt-4" to="/fitora/shop">Back to shop</Link></div>;
  return <ProductContent key={product.data.id} product={product.data} />;
}

