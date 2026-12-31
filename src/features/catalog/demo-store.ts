import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Tables, Json } from "@/lib/database.types";
import type { CartLine } from "@/stores/shopping";
import { demoCategories, demoProducts } from "./demo-catalog";

export type DemoCategory = Tables<"categories">;
export type DemoProduct = Tables<"products"> & {
  product_variants: Tables<"product_variants">[];
  product_images: Tables<"product_images">[];
};
export type DemoOrder = Tables<"orders"> & { order_items: Tables<"order_items">[] };
const date = "2026-01-01T00:00:00.000Z";
const initialCategories: DemoCategory[] = demoCategories.map((c, index) => ({
  ...c, is_active: true, parent_id: null, description: "", image_path: null, sort_order: index * 10,
  seo_title: null, seo_description: null, created_at: date,
}));
const initialProducts: DemoProduct[] = demoProducts.map(p => ({
  id: p.id, name: p.name, slug: p.slug, description: p.description, category_id: p.categories!.id,
  sku: p.sku, brand: p.brand, source_url: p.source_url, attributes: p.attributes, specs_verified: p.specs_verified,
  status: "published", is_featured: false, compare_at_price_bdt: null, seo_title: null, seo_description: null,
  is_active: true, model_path: null, created_at: p.created_at, updated_at: p.created_at,
  product_images: p.product_images.map((image, index) => ({ ...image, id: `${p.id}-image-${index}`, product_id: p.id, created_at: p.created_at })),
  product_variants: p.product_variants.map(v => ({
    ...v, product_id: p.id, sku: v.sku, created_at: p.created_at,
  })),
}));

type DemoState = {
  categories: DemoCategory[]; products: DemoProduct[]; orders: DemoOrder[];
  change: (update: (state: DemoState) => Partial<DemoState>) => void;
  placeOrder: (cart: CartLine[], address: Json, shipping: number) => string;
};
export const useDemoStore = create<DemoState>()(persist((set, get) => ({
  categories: initialCategories, products: initialProducts, orders: [],
  change: update => set(update),
  placeOrder: (cart, address, shipping) => {
    if (!cart.length || !Number.isFinite(shipping) || shipping < 0) throw new Error("Invalid demo order.");
    const state = get();
    const products = state.products.map(p => ({ ...p, product_variants: p.product_variants.map(v => ({ ...v })) }));
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const items: Tables<"order_items">[] = [];
    let subtotal = 0;
    for (const line of cart) {
      const product = products.find(p => p.is_active && p.product_variants.some(v => v.id === line.variantId));
      const variant = product?.product_variants.find(v => v.id === line.variantId);
      if (!product || !variant || !Number.isSafeInteger(line.quantity) || line.quantity < 1 || variant.stock < line.quantity)
        throw new Error("A demo item is unavailable. Update your cart.");
      variant.stock -= line.quantity;
      subtotal += Math.round(variant.price_bdt * 100) * line.quantity;
      items.push({
        id: crypto.randomUUID(), order_id: id, variant_id: variant.id, product_name: product.name,
        size: variant.size, color: variant.color, unit_price_bdt: variant.price_bdt, quantity: line.quantity,
        line_total_bdt: Math.round(variant.price_bdt * 100) * line.quantity / 100,
      });
    }
    const order: DemoOrder = {
      id, user_id: "local-demo", status: "pending", shipping_address: address,
      subtotal_bdt: subtotal / 100, shipping_bdt: shipping, discount_bdt: 0, coupon_code: null, admin_notes: null,
      total_bdt: (subtotal + Math.round(shipping * 100)) / 100,
      final_total_bdt: (subtotal + Math.round(shipping * 100)) / 100,
      payment_method: "cash_on_delivery", payment_status: "pending", tracking_carrier: null,
      tracking_number: null, tracking_url: null, payment_transaction_id: null, paid_at: null, client_request_id: null,
      created_at: now, order_items: items,
    };
    set({ products, orders: [order, ...state.orders] });
    return id;
  },
}), {
  name: "fitora-local-demo-v1",
  version: 3,
  migrate: persisted => {
    const state = persisted as Partial<DemoState>;
    return { ...state, categories: initialCategories, products: initialProducts, orders: state.orders ?? [] };
  },
}));

export function demoCatalog() {
  const { categories, products } = useDemoStore.getState();
  return products.filter(p => p.is_active).sort((a, b) => b.created_at.localeCompare(a.created_at)).map(p => ({
    id: p.id, sku: p.sku, brand: p.brand, source_url: p.source_url,
    attributes: Object.fromEntries(Object.entries(p.attributes && typeof p.attributes === "object" && !Array.isArray(p.attributes) ? p.attributes : {}).filter((entry): entry is [string, string] => typeof entry[1] === "string")),
    specs_verified: p.specs_verified,
    slug: p.slug, name: p.name, description: p.description, created_at: p.created_at, model_path: p.model_path,
    categories: categories.find(c => c.id === p.category_id && c.is_active) ?? null,
    product_images: p.product_images, product_variants: p.product_variants, product_reviews: [],
  }));
}
