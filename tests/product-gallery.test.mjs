import test, { after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { createServer } from "vite";

const root = process.cwd();
const read = rel => readFileSync(path.join(root, rel), "utf8");

const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, optimizeDeps: { noDiscovery: true, include: [] }, appType: "custom" });
after(() => server.close());

const { normalizeGalleryImages, stepGalleryIndex } = await server.ssrLoadModule("/src/features/catalog/product-gallery.tsx");

test("normalizeGalleryImages sorts by sort_order, removes blanks, and never duplicates images", () => {
  const result = normalizeGalleryImages([
    { storage_path: "p1/back.jpg", alt_text: "Back view", sort_order: 2 },
    { storage_path: "p1/front.jpg", alt_text: "Front view", sort_order: 0 },
    { storage_path: "p1/front.jpg", alt_text: "Duplicate front", sort_order: 1 },
    { storage_path: "   ", alt_text: "Empty", sort_order: 3 },
    { storage_path: "p1/detail.jpg", alt_text: "Close-up detail", sort_order: 4 },
  ]);
  assert.deepEqual(result.map(i => i.storage_path), ["p1/front.jpg", "p1/back.jpg", "p1/detail.jpg"]);
  assert.equal(normalizeGalleryImages([{ storage_path: "p1/only.jpg", alt_text: null, sort_order: 0 }]).length, 1);
});

test("stepGalleryIndex wraps cleanly for multi-image galleries and stays 0 otherwise", () => {
  assert.equal(stepGalleryIndex(0, 1, 1), 0);
  assert.equal(stepGalleryIndex(0, 0, -1), 0);
  assert.equal(stepGalleryIndex(0, 4, -1), 3);
  assert.equal(stepGalleryIndex(3, 4, 1), 0);
  assert.equal(stepGalleryIndex(1, 4, 1), 2);
});

test("storefront ProductGallery provides desktop rail, zoom, mobile swipe, dots, counter, and lightbox", () => {
  const tsx = read("src/features/catalog/product-gallery.tsx");
  const css = read("src/features/catalog/product-page.css");
  assert.ok(tsx.includes("gallery-thumbs-desktop"));
  assert.ok(tsx.includes("gallery-thumbs-mobile"));
  assert.ok(tsx.includes("gallery-dots"));
  assert.ok(tsx.includes("gallery-counter"));
  assert.ok(tsx.includes("onTouchStart") && tsx.includes("onTouchEnd"));
  assert.ok(tsx.includes("gallery-lightbox"));
  assert.ok(tsx.includes('event.key === "ArrowLeft"') && tsx.includes('event.key === "ArrowRight"'));
  assert.ok(tsx.includes("setLightboxZoomed"));
  assert.ok(css.includes("galleryFadeIn"));
  assert.ok(css.includes("object-fit: contain"));
});

test("admin ImageManager supports multi-file upload, preview queue, reorder, set primary, alt text, and delete", () => {
  const data = read("src/features/admin/admin-data.ts");
  const admin = read("src/features/admin/products-admin.tsx");
  assert.ok(data.includes("export async function uploadProductImages"));
  assert.ok(data.includes("export async function saveProductImageOrder"));
  assert.ok(data.includes("export async function updateProductImageAlt"));
  assert.ok(admin.includes("multiple"));
  assert.ok(admin.includes("URL.createObjectURL"));
  assert.ok(admin.includes("Set primary"));
  assert.ok(admin.includes("handleDropReorder"));
  assert.ok(admin.includes("fitora-image-view-labels"));
  assert.ok(admin.includes("uploadProductImages"));
  assert.ok(admin.includes("saveProductImageOrder"));
  assert.ok(admin.includes("updateProductImageAlt"));
});
