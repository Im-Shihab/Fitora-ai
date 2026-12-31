import type { CatalogProduct, Category, ProductDetail } from "./catalog-data";
import taaga from "./taaga-demo.json";

const categories: Category[] = ["Tops", "Bottoms", "Outerwear", "Dresses", "Accessories"]
  .map(name => ({ id: "demo-category-" + name.toLowerCase(), name, slug: name.toLowerCase() }));

const styles: [string, string, number, string][] = [
  ["Relaxed Cotton Tee", "tops", 690, "Ivory"], ["Ribbed Knit Top", "tops", 890, "Plum"],
  ["Linen Blend Shirt", "tops", 1490, "Sand"], ["Oversized Graphic Tee", "tops", 990, "Charcoal"],
  ["Straight Leg Denim", "bottoms", 2190, "Blue"], ["Tailored Wide Leg", "bottoms", 1890, "Black"],
  ["Utility Cargo Pants", "bottoms", 2290, "Olive"], ["Pleated Midi Skirt", "bottoms", 1590, "Mocha"],
  ["Denim Trucker", "outerwear", 3290, "Blue"], ["Lightweight Overshirt", "outerwear", 2490, "Stone"],
  ["Cropped Twill Jacket", "outerwear", 2890, "Sand"], ["City Windbreaker", "outerwear", 2690, "Black"],
  ["Wrap Midi Dress", "dresses", 2490, "Wine"], ["Cotton Shirt Dress", "dresses", 2190, "Ivory"],
  ["Evening Slip Dress", "dresses", 2790, "Plum"], ["Tiered Day Dress", "dresses", 2290, "Terracotta"],
  ["Studio Tote", "accessories", 1490, "Plum"], ["Minimal Cap", "accessories", 590, "Black"],
  ["Woven Scarf", "accessories", 790, "Sand"], ["Crossbody Bag", "accessories", 1790, "Mocha"],
];

export const demoCategories = categories;
const originalProducts: ProductDetail[] = styles.map(([name, category, price, color], index) => {
  const slug = name.toLowerCase().replaceAll(" ", "-");
  const sizes = category === "accessories" ? ["One size"] : ["S", "M", "L", "XL"];
  return {
    id: "demo-product-" + slug, slug, name, description: `${name} in ${color}.`,
    created_at: new Date(Date.UTC(2026, 0, 20 - index)).toISOString(),
    categories: categories.find(c => c.slug === category) ?? null,
    product_images: [], product_reviews: [], model_path: null,
    product_variants: sizes.map(size => ({
      id: "demo-variant-" + slug + "-" + size, size, color, price_bdt: price, stock: 12,
    })),
  };
});

export const taagaSources = new Map(taaga.map(p => ["taaga-" + p.sku.toLowerCase(), p.source]));
const taagaProducts: ProductDetail[] = taaga.filter(p => p.price > 0).map((p, index) => {
  const name = p.name.toLowerCase();
  const category = /jacket|shrug/.test(name) ? "outerwear" :
    /dress(?!y)/.test(name) ? "dresses" : /skirt/.test(name) ? "bottoms" : "tops";
  const sizes = p.sizes.length ? p.sizes : ["S", "M", "L", "XL"];
  const color = p.attributes.Colour || "Unspecified";
  const details = Object.entries(p.attributes).map(([key, value]) => `${key}: ${value}`).join(" · ");
  const id = "taaga-" + p.sku;
  return {
    id, slug: "taaga-" + p.sku.toLowerCase(), name: p.name,
    description: `Taaga collection. ${details}. Demo inventory and size availability are simulated.`,
    created_at: new Date(Date.UTC(2026, 1, 1, 0, 0, -index)).toISOString(),
    categories: categories.find(c => c.slug === category) ?? null,
    product_images: p.images.map((path, sort_order) => ({storage_path:path, alt_text:p.name, sort_order})),
    product_reviews: [], model_path: null,
    product_variants: sizes.map(size => ({
      id: `${id}-${size}`, size, color, price_bdt:p.price, stock:12,
    })),
  };
});
export const demoProducts = [...taagaProducts, ...originalProducts];
export function demoCatalogProducts(): CatalogProduct[] { return demoProducts; }
