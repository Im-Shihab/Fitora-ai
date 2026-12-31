import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Package, Plus, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatBdt, imageUrl } from "@/features/catalog/catalog-data";
import type { Tables } from "@/lib/database.types";
import { useStaffRole } from "@/features/auth/use-staff-role";
import {
  adminCategories, adminProduct, adminProducts, archiveProduct, bulkArchiveProducts,
  deleteProductImage, saveProduct, saveVariant, saveVariantStock, slugify, uploadProductImage,
  type AdminCategory, type AdminProduct,
} from "./admin-data";
import {
  AdminBadge, AdminConfirmDialog, AdminEmpty, AdminHeading, AdminSearchInput,
  AdminState, AdminStatusTabs, statusTone, useAdminRefresh,
} from "./admin-ui";

type ProductTab = "all" | "active" | "draft" | "archived" | "unconfirmed";

function priceRangeLabel(product: AdminProduct) {
  if (!product.product_variants.length) return "—";
  const prices = product.product_variants.map(v => Number(v.price_bdt)).filter(Number.isFinite);
  if (!prices.length) return "—";
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  return min === max ? formatBdt(min) : `${formatBdt(min)} – ${formatBdt(max)}`;
}

function productThumb(product: AdminProduct) {
  const first = [...product.product_images].sort((a, b) => a.sort_order - b.sort_order)[0];
  return first ? imageUrl(first.storage_path) : null;
}

export function ProductsAdminPage() {
  const { role } = useStaffRole();
  const canManageCatalog = role !== "inventory_manager";
  const products = useQuery({ queryKey: ["admin", "products"], queryFn: ({ signal }) => adminProducts(signal) });
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState<ProductTab>("all");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const refresh = useAdminRefresh();
  const archive = useMutation({ mutationFn: ({ id, active }: { id: string; active: boolean }) => archiveProduct(id, active), onSuccess: refresh });
  const bulk = useMutation({
    mutationFn: ({ ids, active }: { ids: string[]; active: boolean }) => bulkArchiveProducts(ids, active),
    onSuccess: () => { setSelected([]); refresh(); },
  });

  const all = products.data ?? [];
  const categoryOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of all) {
      if (p.category_id && p.categories?.name) map.set(p.category_id, p.categories.name);
    }
    return [...map.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  }, [all]);

  const counts = useMemo(() => ({
    all: all.length,
    active: all.filter(p => p.is_active).length,
    draft: all.filter(p => p.status === "draft").length,
    archived: all.filter(p => !p.is_active && p.status !== "draft").length,
    unconfirmed: all.filter(p => !p.product_variants.length || p.product_variants.some(v => !v.stock_confirmed)).length,
  }), [all]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return all.filter(p => {
      if (categoryFilter && p.category_id !== categoryFilter) return false;
      if (tab === "active" && !p.is_active) return false;
      if (tab === "draft" && p.status !== "draft") return false;
      if (tab === "archived" && (p.is_active || p.status === "draft")) return false;
      if (tab === "unconfirmed" && p.product_variants.length > 0 && p.product_variants.every(v => v.stock_confirmed)) return false;
      if (q && !`${p.name} ${p.slug} ${p.categories?.name ?? ""} ${p.product_variants.map(v => v.sku).join(" ")}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [all, search, tab, categoryFilter]);

  function toggle(id: string) {
    setSelected(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  }
  function toggleAll() {
    const ids = filtered.map(p => p.id);
    setSelected(prev => ids.every(id => prev.includes(id)) ? prev.filter(id => !ids.includes(id)) : [...new Set([...prev, ...ids])]);
  }
  const allFilteredSelected = filtered.length > 0 && filtered.every(p => selected.includes(p.id));

  return (
    <div className="admin-page">
      <AdminHeading
        title="Products"
        description={canManageCatalog ? "Manage catalog products, pricing, variants, images, and publication status." : "Confirm and update stock quantities across catalog products."}
        action={canManageCatalog ? <Button asChild><Link to="/fitora/admin/products/new"><Plus size={15} /> Add product</Link></Button> : undefined}
      />

      <div className="adm-filter-card">
        <AdminSearchInput value={search} onChange={setSearch} placeholder="Search name, slug, SKU, or category…" ariaLabel="Search products" />
        <select className="adm-select" aria-label="Filter by category" value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)}>
          <option value="">All categories</option>
          {categoryOptions.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
        </select>
        {(search || categoryFilter || tab !== "all") && (
          <Button type="button" variant="ghost" size="sm" onClick={() => { setSearch(""); setCategoryFilter(""); setTab("all"); }}>Reset</Button>
        )}
      </div>

      <AdminStatusTabs<ProductTab>
        active={tab}
        onChange={setTab}
        ariaLabel="Filter products by status"
        items={[
          { key: "all", label: "All", count: counts.all },
          { key: "active", label: "Active", count: counts.active },
          { key: "draft", label: "Draft", count: counts.draft },
          { key: "archived", label: "Archived", count: counts.archived },
          { key: "unconfirmed", label: "Needs confirmation", count: counts.unconfirmed },
        ]}
      />

      {canManageCatalog && selected.length > 0 && (
        <div className="admin-bulk-bar">
          <strong>{selected.length} selected</strong>
          <Button size="sm" variant="outline" disabled={bulk.isPending} onClick={() => bulk.mutate({ ids: selected, active: true })}>Publish selected</Button>
          <Button size="sm" variant="outline" disabled={bulk.isPending} onClick={() => bulk.mutate({ ids: selected, active: false })}>Archive selected</Button>
          <Button size="sm" variant="ghost" onClick={() => setSelected([])}>Clear</Button>
        </div>
      )}

      {archive.error && <AdminState error={archive.error} />}
      {bulk.error && <AdminState error={bulk.error} />}

      <AdminState loading={products.isPending} error={products.error} retry={() => void products.refetch()}>
        {!filtered.length ? (
          <AdminEmpty>No matching products found.</AdminEmpty>
        ) : (
          <>
            <div className="admin-table-wrap adm-desktop-orders">
              <table className="admin-table">
                <thead>
                  <tr>
                    {canManageCatalog && (
                      <th style={{ width: 36 }}>
                        <input type="checkbox" aria-label="Select all visible products" checked={allFilteredSelected} onChange={toggleAll} />
                      </th>
                    )}
                    <th>Product</th>
                    <th>Category</th>
                    <th>Price</th>
                    <th>Stock</th>
                    <th>Inventory</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(p => {
                    const thumb = productThumb(p);
                    const totalStock = p.product_variants.reduce((s, v) => s + v.stock, 0);
                    const confirmed = p.product_variants.length > 0 && p.product_variants.every(v => v.stock_confirmed);
                    const statusLabel = p.is_active ? "Active" : p.status === "draft" ? "Draft" : "Archived";
                    return (
                      <tr key={p.id}>
                        {canManageCatalog && (
                          <td><input type="checkbox" aria-label={`Select ${p.name}`} checked={selected.includes(p.id)} onChange={() => toggle(p.id)} /></td>
                        )}
                        <td>
                          <div className="adm-cell-product">
                            {thumb ? (
                              <img src={thumb} alt="" className="adm-thumb" loading="lazy" />
                            ) : (
                              <span className="adm-thumb" aria-hidden="true"><Package size={15} /></span>
                            )}
                            <div className="adm-cell-meta">
                              <Link to={`/fitora/admin/products/${p.id}/edit`}>{p.name}</Link>
                              <small>{p.product_variants.length} {p.product_variants.length === 1 ? "variant" : "variants"} · <code>{p.slug}</code></small>
                            </div>
                          </div>
                        </td>
                        <td>{p.categories?.name ?? "—"}</td>
                        <td className="tabular">{priceRangeLabel(p)}</td>
                        <td className="tabular font-semibold">{totalStock}</td>
                        <td>
                          <AdminBadge tone={!p.product_variants.length ? "neutral" : confirmed ? "good" : "warn"}>
                            {!p.product_variants.length ? "No variants" : confirmed ? "Confirmed" : "Needs confirmation"}
                          </AdminBadge>
                        </td>
                        <td><AdminBadge tone={statusTone(statusLabel)}>{statusLabel}</AdminBadge></td>
                        <td>
                          <div className="admin-actions">
                            <Button asChild size="sm" variant="outline">
                              <Link to={`/fitora/admin/products/${p.id}/edit`}>{canManageCatalog ? "Edit" : "Manage stock"}</Link>
                            </Button>
                            {canManageCatalog && (
                              <Button size="sm" variant="ghost" disabled={archive.isPending} onClick={() => archive.mutate({ id: p.id, active: !p.is_active })}>
                                {p.is_active ? "Archive" : "Restore"}
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="adm-mobile-orders">
              {filtered.map(p => {
                const thumb = productThumb(p);
                const totalStock = p.product_variants.reduce((s, v) => s + v.stock, 0);
                const statusLabel = p.is_active ? "Active" : p.status === "draft" ? "Draft" : "Archived";
                return (
                  <Link key={p.id} to={`/fitora/admin/products/${p.id}/edit`} className="adm-order-card">
                    <div className="adm-cell-product">
                      {thumb ? <img src={thumb} alt="" className="adm-thumb" loading="lazy" /> : <span className="adm-thumb"><Package size={15} /></span>}
                      <div className="adm-cell-meta">
                        <strong>{p.name}</strong>
                        <small>{p.categories?.name ?? "Uncategorized"}</small>
                      </div>
                    </div>
                    <div className="adm-order-card-row"><span>Price</span><strong className="tabular">{priceRangeLabel(p)}</strong></div>
                    <div className="adm-order-card-row"><span>Stock</span><span className="tabular">{totalStock} ({p.product_variants.length} SKUs)</span></div>
                    <div className="adm-order-card-row"><span>Status</span><AdminBadge tone={statusTone(statusLabel)}>{statusLabel}</AdminBadge></div>
                  </Link>
                );
              })}
            </div>
          </>
        )}
      </AdminState>
    </div>
  );
}

const slugSchema = z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and hyphens.");
const productSchema = z.object({
  name: z.string().trim().min(1, "Enter a product name."),
  slug: slugSchema,
  description: z.string(),
  model_path: z.string().trim().refine(value => !value || /\.glb$/i.test(value), "Enter a GLB storage path or leave it empty."),
  category_id: z.string().min(1, "Choose a category."),
  status: z.enum(["draft", "published", "archived"]),
  is_featured: z.boolean(),
  compare_at_price_bdt: z.string().trim(),
  seo_title: z.string().trim().max(160),
  seo_description: z.string().trim().max(320),
});
type ProductForm = z.infer<typeof productSchema>;

function ProductFormPanel({ product, categories }: { product?: AdminProduct; categories: AdminCategory[] }) {
  const navigate = useNavigate();
  const refresh = useAdminRefresh();
  const form = useForm<ProductForm>({
    resolver: zodResolver(productSchema),
    defaultValues: product ? {
      name: product.name, slug: product.slug, description: product.description, category_id: product.category_id,
      model_path: product.model_path ?? "",
      status: (product.status === "draft" || product.status === "archived" ? product.status : product.is_active ? "published" : "archived"),
      is_featured: product.is_featured ?? false,
      compare_at_price_bdt: product.compare_at_price_bdt !== null && product.compare_at_price_bdt !== undefined ? String(product.compare_at_price_bdt) : "",
      seo_title: product.seo_title ?? "",
      seo_description: product.seo_description ?? "",
    } : {
      name: "", slug: "", description: "", category_id: "", model_path: "",
      status: "draft", is_featured: false, compare_at_price_bdt: "", seo_title: "", seo_description: "",
    },
  });
  const save = useMutation({
    mutationFn: (value: ProductForm) => {
      const compareAt = value.compare_at_price_bdt ? Number(value.compare_at_price_bdt) : null;
      if (compareAt !== null && (!Number.isFinite(compareAt) || compareAt < 0)) {
        throw new Error("Compare-at price must be a nonnegative number.");
      }
      return saveProduct({
        name: value.name,
        slug: value.slug,
        description: value.description,
        category_id: value.category_id,
        model_path: value.model_path || null,
        status: value.status,
        is_active: value.status === "published",
        is_featured: value.is_featured,
        compare_at_price_bdt: compareAt,
        seo_title: value.seo_title || null,
        seo_description: value.seo_description || null,
      }, product?.id);
    },
    onSuccess: (id) => {
      refresh();
      if (!product) navigate(`/fitora/admin/products/${id}/edit`, { replace: true });
    },
  });
  return (
    <form className="admin-form admin-panel" style={{ maxWidth: "100%" }} onSubmit={form.handleSubmit(value => save.mutate(value))}>
      <h2>Product details</h2>
      <div className="admin-field-grid">
        <label>Name<Input {...form.register("name")} onBlur={() => {
          if (!form.getValues("slug")) form.setValue("slug", slugify(form.getValues("name")));
        }} /></label>
        <label>Slug<Input {...form.register("slug")} /></label>
        <label>Category<select {...form.register("category_id")}><option value="">Choose a category</option>
          {categories.filter(c => c.is_active || c.id === product?.category_id).map(c => <option key={c.id} value={c.id}>{c.name}{!c.is_active ? " (archived)" : ""}</option>)}
        </select></label>
        <label>Status<select {...form.register("status")}>
          <option value="draft">Draft (hidden)</option>
          <option value="published">Published (live in storefront)</option>
          <option value="archived">Archived (hidden)</option>
        </select></label>
        <label>Compare-at price (optional BDT)<Input type="number" min="0" step="0.01" placeholder="e.g. 3200" {...form.register("compare_at_price_bdt")} /></label>
        <label>GLB storage path (optional)<Input placeholder="models/style.glb" {...form.register("model_path")} /></label>
      </div>
      <label>Description<textarea rows={4} {...form.register("description")} /></label>
      <label className="admin-checkbox"><input type="checkbox" {...form.register("is_featured")} /> Featured product</label>
      <div className="admin-field-grid">
        <label>SEO title (optional)<Input maxLength={160} {...form.register("seo_title")} /></label>
        <label>SEO description (optional)<Input maxLength={320} {...form.register("seo_description")} /></label>
      </div>
      {Object.values(form.formState.errors).map((e, i) => <p key={i} className="admin-error" role="alert">{e.message}</p>)}
      {save.error && <p className="admin-error" role="alert">{save.error.message}</p>}
      {save.isSuccess && <p className="admin-note" role="status">Product saved.</p>}
      <Button type="submit" disabled={save.isPending}>{save.isPending ? "Saving…" : "Save product"}</Button>
    </form>
  );
}

const variantSchema = z.object({
  sku: z.string().trim().min(1, "Enter a SKU."), size: z.string().trim().min(1, "Enter a size."),
  color: z.string().trim().min(1, "Enter a color."), price_bdt: z.number().min(0, "Price must be nonnegative."),
  stock: z.number().int().min(0, "Stock must be a nonnegative integer."),
});
type VariantForm = z.infer<typeof variantSchema>;

function VariantEditor({ productId, variant, stockOnly = false, done }: { productId: string; variant?: Tables<"product_variants">; stockOnly?: boolean; done: () => void }) {
  const refresh = useAdminRefresh();
  const form = useForm<VariantForm>({ resolver: zodResolver(variantSchema), defaultValues: variant ?? { sku: "", size: "", color: "", price_bdt: 0, stock: 0 } });
  const save = useMutation({
    mutationFn: (value: VariantForm) => stockOnly && variant
      ? saveVariantStock(productId, variant.id, value.stock)
      : saveVariant(productId, value, variant?.id),
    onSuccess: () => { refresh(); done(); },
  });
  return (
    <form className="admin-form admin-panel" style={{ maxWidth: "100%" }} onSubmit={form.handleSubmit(value => save.mutate(value))}>
      <h3>{stockOnly ? `Update stock · ${variant?.sku}` : variant ? "Edit variant" : "Add variant"}</h3>
      <p className="admin-note">Saving confirms this exact stock quantity. Enter 0 when the variant is confirmed out of stock.</p>
      <div className="admin-field-grid">
        {!stockOnly && <>
          <label>SKU<Input {...form.register("sku")} /></label><label>Size<Input {...form.register("size")} /></label>
          <label>Color<Input {...form.register("color")} /></label>
          <label>Price (BDT)<Input type="number" min="0" step="0.01" {...form.register("price_bdt", { valueAsNumber: true })} /></label>
        </>}
        <label>Stock<Input type="number" min="0" step="1" {...form.register("stock", { valueAsNumber: true })} /></label>
      </div>
      {Object.values(form.formState.errors).map((e, i) => <p key={i} className="admin-error" role="alert">{e.message}</p>)}
      {save.error && <p className="admin-error" role="alert">{save.error.message}</p>}
      <div className="admin-actions"><Button type="submit" disabled={save.isPending}>{stockOnly ? "Confirm stock" : "Save variant"}</Button><Button variant="outline" onClick={done}>Cancel</Button></div>
    </form>
  );
}

function VariantManager({ product, stockOnly = false }: { product: AdminProduct; stockOnly?: boolean }) {
  const [editing, setEditing] = useState<string | null>(null);
  return (
    <section className="admin-section">
      <div className="admin-section-head">
        <div><h2>Variants &amp; stock</h2><p className="admin-note">Track SKUs, pricing, and confirmed stock quantities.</p></div>
        {!stockOnly && <Button size="sm" onClick={() => setEditing("new")}><Plus size={14} /> Add variant</Button>}
      </div>
      {editing && <VariantEditor key={editing} productId={product.id} stockOnly={stockOnly} variant={product.product_variants.find(v => v.id === editing)} done={() => setEditing(null)} />}
      {!product.product_variants.length ? <AdminEmpty>No variants yet.</AdminEmpty> : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead><tr><th>SKU</th><th>Size / color</th><th>Price</th><th>Stock</th><th>Confirmation</th><th></th></tr></thead>
            <tbody>
              {product.product_variants.map(v => (
                <tr key={v.id}>
                  <td><code>{v.sku}</code></td>
                  <td>{v.size} / {v.color}</td>
                  <td className="tabular">{formatBdt(v.price_bdt)}</td>
                  <td className="tabular font-semibold">{v.stock}</td>
                  <td><AdminBadge tone={v.stock_confirmed ? "good" : "warn"}>{v.stock_confirmed ? "Confirmed" : "Needs confirmation"}</AdminBadge></td>
                  <td><Button size="sm" variant="outline" onClick={() => setEditing(v.id)}>{stockOnly ? "Update stock" : "Edit"}</Button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function ImageManager({ product }: { product: AdminProduct }) {
  const [file, setFile] = useState<File | null>(null);
  const [inputKey, setInputKey] = useState(0);
  const refresh = useAdminRefresh();
  const upload = useMutation({
    mutationFn: () => {
      if (!file) throw new Error("Choose an image.");
      const next = Math.max(-1, ...product.product_images.map(i => i.sort_order)) + 1;
      return uploadProductImage(product.id, file, next);
    },
    onSuccess: () => { setFile(null); setInputKey(k => k + 1); refresh(); },
  });
  const remove = useMutation({
    mutationFn: (image: Tables<"product_images">) => deleteProductImage(product.id, image.id, image.storage_path),
    onSuccess: refresh,
  });
  return (
    <section className="admin-section">
      <h2>Product images</h2>
      <p className="admin-note">JPEG, PNG or WebP, up to 5 MB each.</p>
      <div className="admin-image-list">
        {[...product.product_images].sort((a, b) => a.sort_order - b.sort_order).map(i => (
          <div key={i.id} className="space-y-1">
            <img src={imageUrl(i.storage_path)} alt={i.alt_text ?? product.name} />
            <AdminConfirmDialog
              title="Remove product image?"
              description="This permanently removes the image from the product gallery and storage."
              confirmLabel="Remove"
              disabled={remove.isPending}
              onConfirm={() => remove.mutate(i)}
              trigger={<Button type="button" size="sm" variant="outline"><Trash2 size={13} /> Remove</Button>}
            />
          </div>
        ))}
      </div>
      <form className="adm-upload-box" onSubmit={e => { e.preventDefault(); upload.mutate(); }}>
        <input key={inputKey} type="file" accept="image/jpeg,image/png,image/webp" aria-label="Choose product image" onChange={e => setFile(e.target.files?.[0] ?? null)} />
        <Button type="submit" size="sm" disabled={!file || upload.isPending}><Upload size={14} /> {upload.isPending ? "Uploading…" : "Upload image"}</Button>
      </form>
      {upload.error && <p className="admin-error" role="alert">{upload.error.message}</p>}
      {remove.error && <p className="admin-error" role="alert">{remove.error.message}</p>}
      {upload.isSuccess && <p className="admin-note" role="status">Image uploaded.</p>}
    </section>
  );
}

export function ProductEditorPage() {
  const { id } = useParams();
  const { role } = useStaffRole();
  const stockOnly = role === "inventory_manager";
  const categories = useQuery({ queryKey: ["admin", "categories"], queryFn: ({ signal }) => adminCategories(signal), enabled: !stockOnly });
  const product = useQuery({ queryKey: ["admin", "product", id], queryFn: ({ signal }) => adminProduct(id!, signal), enabled: !!id });
  return (
    <div className="admin-page">
      <AdminHeading
        title={stockOnly ? "Manage stock" : id ? "Edit product" : "Add product"}
        description={stockOnly ? "Confirm and update stock counts for this product’s variants." : "Save product details, add variants and images, then publish the product."}
        action={<Button asChild variant="outline"><Link to="/fitora/admin/products">Back to products</Link></Button>}
      />
      <AdminState
        loading={(!stockOnly && categories.isPending) || (!!id && product.isPending)}
        error={(!stockOnly ? categories.error : null) || (id ? product.error : null)}
        retry={() => { if (!stockOnly) void categories.refetch(); if (id) void product.refetch(); }}
      >
        {id && !product.data ? <AdminEmpty>Product not found.</AdminEmpty> : (
          <>
            {!stockOnly && <ProductFormPanel key={id ?? "new"} product={product.data ?? undefined} categories={categories.data ?? []} />}
            {product.data && <><VariantManager product={product.data} stockOnly={stockOnly} />{!stockOnly && <ImageManager product={product.data} />}</>}
          </>
        )}
      </AdminState>
    </div>
  );
}
