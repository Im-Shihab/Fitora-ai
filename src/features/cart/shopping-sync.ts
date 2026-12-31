import { supabase } from "@/lib/supabase";
import { fetchProductsByIds } from "@/features/catalog/catalog-data";
import { isDemoCatalog } from "@/features/catalog/catalog-source";
import type { CartLine, SavedProduct } from "@/stores/shopping";

type VariantProduct = {
  id: string;
  slug: string;
  name: string;
  product_images: { storage_path: string; sort_order: number }[];
};
type VariantRow = {
  id: string;
  product_id: string;
  sku: string;
  size: string;
  color: string;
  price_bdt: number;
  stock: number;
  stock_confirmed: boolean;
  products: VariantProduct;
};

function client() {
  if (!supabase) throw new Error("Shopping sync is not configured.");
  return supabase;
}

export function mergeQuantities(
  remoteItems: { variant_id: string; quantity: number }[],
  localItems: { variantId: string; quantity: number }[],
) {
  const quantities = new Map<string, number>();
  for (const line of remoteItems) quantities.set(line.variant_id, Math.max(1, Math.min(20, line.quantity)));
  for (const line of localItems) {
    quantities.set(line.variantId, Math.max(1, Math.min(20, Math.max(quantities.get(line.variantId) ?? 0, line.quantity))));
  }
  return quantities;
}

export async function loadShoppingSnapshot(
  profileId: string,
  localCart: CartLine[],
  localWishlist: SavedProduct[],
) {
  const [remoteCart, remoteWishlist] = await Promise.all([
    client().from("cart_items").select("variant_id,quantity").eq("user_id", profileId),
    client().from("wishlist_items").select("product_id").eq("user_id", profileId),
  ]);
  if (remoteCart.error) throw new Error(remoteCart.error.message);
  if (remoteWishlist.error) throw new Error(remoteWishlist.error.message);

  const quantities = mergeQuantities(remoteCart.data ?? [], localCart);
  const variantIds = [...quantities.keys()];
  let variantRows: VariantRow[] = [];
  if (variantIds.length) {
    const { data, error } = await client().from("product_variants")
      .select("id,product_id,sku,size,color,price_bdt,stock,stock_confirmed,products!inner(id,slug,name,product_images(storage_path,sort_order))")
      .in("id", variantIds).eq("products.is_active", true);
    if (error) throw new Error(error.message);
    variantRows = (data ?? []) as unknown as VariantRow[];
  }
  const cart: CartLine[] = variantRows.map(variant => {
    const imagePath = [...variant.products.product_images].sort((a, b) => a.sort_order - b.sort_order)[0]?.storage_path;
    const stock = variant.stock_confirmed ? variant.stock : 0;
    return {
      productId: variant.product_id, variantId: variant.id, slug: variant.products.slug,
      name: variant.products.name, imagePath, size: variant.size, color: variant.color,
      price: variant.price_bdt, unitPrice: variant.price_bdt, stock,
      quantity: Math.max(1, Math.min(20, quantities.get(variant.id) ?? 1, stock)),
    };
  });
  const productIds = [...new Set([
    ...(remoteWishlist.data ?? []).map(item => item.product_id),
    ...localWishlist.map(item => item.productId),
  ])];
  const products = await fetchProductsByIds(productIds, AbortSignal.timeout(12_000));
  const saved = new Map(localWishlist.map(item => [item.productId, item]));
  const wishlist: SavedProduct[] = products.map(product => {
    const original = saved.get(product.id);
    const variant = product.product_variants.find(item => item.stock_confirmed && item.stock > 0);
    const imagePath = [...product.product_images].sort((a, b) => a.sort_order - b.sort_order)[0]?.storage_path;
    return {
      productId: product.id, slug: product.slug, name: product.name,
      price: variant?.price_bdt ?? original?.price ?? null,
      imagePath: imagePath ?? original?.imagePath, color: variant?.color ?? original?.color,
    };
  });
  return { cart, wishlist };
}

export async function persistShoppingSnapshot(profileId: string, cart: CartLine[], wishlist: SavedProduct[]) {
  const db = client();
  const [remoteCart, remoteWishlist] = await Promise.all([
    db.from("cart_items").select("variant_id").eq("user_id", profileId),
    db.from("wishlist_items").select("product_id").eq("user_id", profileId),
  ]);
  if (remoteCart.error) throw new Error(remoteCart.error.message);
  if (remoteWishlist.error) throw new Error(remoteWishlist.error.message);
  const cartIds = new Set(cart.map(item => item.variantId));
  const wishlistIds = new Set(wishlist.map(item => item.productId));
  const staleCart = (remoteCart.data ?? []).map(item => item.variant_id).filter(id => !cartIds.has(id));
  const staleWishlist = (remoteWishlist.data ?? []).map(item => item.product_id).filter(id => !wishlistIds.has(id));
  const writes: PromiseLike<{ error: { message: string } | null }>[] = [];
  if (cart.length) writes.push(db.from("cart_items").upsert(
    cart.map(item => ({ user_id: profileId, variant_id: item.variantId, quantity: Math.max(1, Math.min(20, item.quantity)) })),
    { onConflict: "user_id,variant_id" },
  ));
  if (wishlist.length) writes.push(db.from("wishlist_items").upsert(
    wishlist.map(item => ({ user_id: profileId, product_id: item.productId })), { onConflict: "user_id,product_id" },
  ));
  for (let i = 0; i < staleCart.length; i += 100) writes.push(db.from("cart_items").delete().eq("user_id", profileId).in("variant_id", staleCart.slice(i, i + 100)));
  for (let i = 0; i < staleWishlist.length; i += 100) writes.push(db.from("wishlist_items").delete().eq("user_id", profileId).in("product_id", staleWishlist.slice(i, i + 100)));
  const results = await Promise.all(writes);
  const failed = results.find(result => result.error);
  if (failed?.error) throw new Error(failed.error.message);
}

export async function ensureLiveShoppingMode() {
  return !(await isDemoCatalog());
}
