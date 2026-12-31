import { create } from "zustand";
import { persist } from "zustand/middleware";
import taaga from "@/features/catalog/data/taaga-products.json";

const importedVariantIds=new Set(taaga.products.flatMap(product=>
  (product.sizes.length?product.sizes:["Unspecified"]).map(size=>
    `taaga-${product.sku.toLowerCase()}-${size.toLowerCase().replace(/[^a-z0-9]+/g,"-")}`)));
const importedProductIds=new Set(taaga.products.map(product=>`taaga-${product.sku.toLowerCase()}`));

export type SavedProduct = { productId: string; slug: string; name: string; price: number | null; imagePath?: string; color?: string };
export type CartLine = SavedProduct & {
  variantId: string; size: string; color: string; unitPrice: number; stock: number; quantity: number;
};
export type CartAvailability = { id: string; stock: number; price_bdt: number; stock_confirmed?: boolean };
type ShoppingState = {
  ownerUid: string | null;
  wishlist: SavedProduct[];
  cart: CartLine[];
  toggleWishlist: (product: SavedProduct) => void;
  addCart: (line: CartLine) => boolean;
  setQuantity: (variantId: string, quantity: number) => void;
  removeCart: (variantId: string) => void;
  updateAvailability: (ids: string[], variants: CartAvailability[]) => void;
};
export const useShopping = create<ShoppingState>()(persist((set, get) => ({
  ownerUid: null,
  wishlist: [],
  cart: [],
  toggleWishlist: (product) => set(state => ({
    wishlist: state.wishlist.some(item => item.productId === product.productId)
      ? state.wishlist.filter(item => item.productId !== product.productId) : [...state.wishlist, product],
  })),
  addCart: (line) => {
    if (!Number.isSafeInteger(line.quantity) || !Number.isSafeInteger(line.stock) ||
      !Number.isFinite(line.unitPrice) || line.unitPrice < 0 || line.quantity < 1 || line.stock < 1) return false;
    const existing = get().cart.find(item => item.variantId === line.variantId);
    if ((existing?.quantity ?? 0) + line.quantity > line.stock) return false;
    set(state => ({ cart: existing
      ? state.cart.map(item => item.variantId === line.variantId ? {...line, quantity: item.quantity + line.quantity} : item)
      : [...state.cart, line] }));
    return true;
  },
  setQuantity: (variantId, quantity) => set(state => ({ cart: state.cart.map(item => item.variantId === variantId && item.stock > 0 && Number.isFinite(quantity)
    ? {...item, quantity: Math.max(1, Math.min(item.stock, Math.floor(quantity)))} : item) })),
  removeCart: (variantId) => set(state => ({ cart: state.cart.filter(item => item.variantId !== variantId) })),
  updateAvailability: (ids, variants) => set(state => {
    const checked = new Set(ids);
    const byId = new Map(variants.map(variant => [variant.id, variant]));
    const cart = state.cart.map(item => {
      if (!checked.has(item.variantId)) return item;
      const variant = byId.get(item.variantId);
      const stock = variant?.stock_confirmed === false ? 0 : variant?.stock ?? 0;
      const unitPrice = variant?.price_bdt ?? item.unitPrice;
      const quantity = Math.max(1, Math.min(item.quantity, stock));
      return stock === item.stock && unitPrice === item.unitPrice && quantity === item.quantity
        ? item : {...item, stock, unitPrice, price: unitPrice, quantity};
    });
    return cart.every((item, index) => item === state.cart[index]) ? state : { cart };
  }),
}), {
  name:"fitora-shopping-v1", version:3,
  migrate:persisted=>{
    const state=persisted as Partial<ShoppingState>;
    return {
      ...state,
      ownerUid: state.ownerUid ?? null,
      cart:(state.cart??[]).filter(line=>!line.productId.startsWith("demo-product-")&&
        (!line.productId.startsWith("taaga-")||importedVariantIds.has(line.variantId))),
      wishlist:(state.wishlist??[]).filter(item=>!item.productId.startsWith("demo-product-")&&
        (!item.productId.startsWith("taaga-")||importedProductIds.has(item.productId))),
    };
  },
}));

export function cartSubtotal(cart: CartLine[]) {
  return cart.reduce((total, item) => total + Math.round(item.unitPrice * 100) * item.quantity, 0) / 100;
}

export const useCartDrawer = create<{ open: boolean; setOpen: (open: boolean) => void }>((set) => ({
  open: false, setOpen: (open) => set({ open }),
}));

