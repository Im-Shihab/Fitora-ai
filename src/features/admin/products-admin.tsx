import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatBdt, imageUrl } from "@/features/catalog/catalog-data";
import type { Tables } from "@/lib/database.types";
import { useStaffRole } from "@/features/auth/use-staff-role";
import { adminCategories, adminProduct, adminProducts, archiveProduct, bulkArchiveProducts, deleteProductImage, saveProduct, saveVariant, saveVariantStock, slugify, uploadProductImage, type AdminCategory, type AdminProduct } from "./admin-data";
import { AdminEmpty, AdminHeading, AdminState, useAdminRefresh } from "./admin-ui";

export function ProductsAdminPage() {
  const { role } = useStaffRole();
  const canManageCatalog = role !== "inventory_manager";
  const products = useQuery({queryKey:["admin","products"], queryFn:({signal}) => adminProducts(signal)});
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const refresh = useAdminRefresh();
  const archive = useMutation({mutationFn:({id,active}:{id:string;active:boolean}) => archiveProduct(id,active), onSuccess:refresh});
  const bulk = useMutation({
    mutationFn: ({ ids, active }: { ids: string[]; active: boolean }) => bulkArchiveProducts(ids, active),
    onSuccess: () => { setSelected([]); refresh(); },
  });
  const filtered = products.data?.filter(p => (p.name + " " + p.slug).toLowerCase().includes(search.toLowerCase())) ?? [];
  function toggle(id: string) { setSelected(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]); }
  return <div className="admin-page">
    <AdminHeading title="Products" description={canManageCatalog ? "Manage product details, variants and availability." : "Confirm and update stock quantities."}
      action={canManageCatalog ? <Button asChild><Link to="/fitora/admin/products/new">Add product</Link></Button> : undefined} />
    <Input className="admin-search" type="search" placeholder="Search products" aria-label="Search products" value={search} onChange={e => setSearch(e.target.value)} />
    {canManageCatalog && selected.length > 0 && <div className="admin-bulk-bar">
      <strong>{selected.length} selected</strong>
      <Button size="sm" variant="outline" disabled={bulk.isPending} onClick={() => bulk.mutate({ ids: selected, active: true })}>Publish selected</Button>
      <Button size="sm" variant="outline" disabled={bulk.isPending} onClick={() => bulk.mutate({ ids: selected, active: false })}>Archive selected</Button>
      <Button size="sm" variant="ghost" onClick={() => setSelected([])}>Clear</Button>
    </div>}
    {archive.error && <AdminState error={archive.error} />}
    <AdminState loading={products.isPending} error={products.error} retry={() => void products.refetch()}>
      {!filtered.length ? <AdminEmpty>No matching products.</AdminEmpty> :
        <div className="admin-table-wrap"><table className="admin-table"><thead><tr>{canManageCatalog && <th></th>}<th>Product</th><th>Category</th><th>Variants</th><th>Stock</th><th>Inventory confirmation</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>{filtered.map(p => <tr key={p.id}>
            {canManageCatalog && <td><input type="checkbox" aria-label={`Select ${p.name}`} checked={selected.includes(p.id)} onChange={() => toggle(p.id)} /></td>}
            <td><Link to={`/fitora/admin/products/${p.id}/edit`}>{p.name}</Link></td>
            <td>{p.categories?.name ?? "—"}</td><td>{p.product_variants.length}</td><td>{p.product_variants.reduce((s,v) => s+v.stock,0)}</td>
            <td>{!p.product_variants.length ? "No variants" : p.product_variants.every(v=>v.stock_confirmed) ? "Confirmed" : "Needs confirmation"}</td>
            <td><span className={`admin-badge ${p.is_active ? "admin-badge-good" : "admin-badge-warn"}`}>{p.is_active ? "Active" : "Archived"}</span></td><td><div className="admin-actions">
              <Button asChild size="sm" variant="outline"><Link to={`/fitora/admin/products/${p.id}/edit`}>{canManageCatalog ? "Edit" : "Manage stock"}</Link></Button>
              {canManageCatalog && <Button size="sm" variant="ghost" disabled={archive.isPending} onClick={() => archive.mutate({id:p.id,active:!p.is_active})}>{p.is_active ? "Archive" : "Restore"}</Button>}
            </div></td></tr>)}</tbody></table></div>}
    </AdminState>
  </div>;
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
      refresh(); if (!product) navigate(`/fitora/admin/products/${id}/edit`, { replace: true });
    },
  });
  return <form className="admin-form admin-panel" onSubmit={form.handleSubmit(value => save.mutate(value))}>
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
    <Button type="submit" disabled={save.isPending}>Save product</Button>
  </form>;
}
const variantSchema = z.object({
  sku:z.string().trim().min(1,"Enter a SKU."), size:z.string().trim().min(1,"Enter a size."),
  color:z.string().trim().min(1,"Enter a color."), price_bdt:z.number().min(0,"Price must be nonnegative."),
  stock:z.number().int().min(0,"Stock must be a nonnegative integer."),
});
type VariantForm = z.infer<typeof variantSchema>;
function VariantEditor({productId, variant, stockOnly = false, done}:{productId:string; variant?:Tables<"product_variants">; stockOnly?: boolean; done:()=>void}) {
  const refresh = useAdminRefresh();
  const form = useForm<VariantForm>({resolver:zodResolver(variantSchema), defaultValues:variant ?? {sku:"",size:"",color:"",price_bdt:0,stock:0}});
  const save = useMutation({
    mutationFn:(value:VariantForm) => stockOnly && variant
      ? saveVariantStock(productId, variant.id, value.stock)
      : saveVariant(productId, value, variant?.id),
    onSuccess:() => {refresh();done();},
  });
  return <form className="admin-form admin-panel" onSubmit={form.handleSubmit(value => save.mutate(value))}>
    <h3>{stockOnly ? `Update stock · ${variant?.sku}` : variant ? "Edit variant" : "Add variant"}</h3>
    <p className="admin-note">Saving confirms this exact stock quantity. Enter 0 when the variant is confirmed out of stock.</p>
    <div className="admin-field-grid">
      {!stockOnly && <>
        <label>SKU<Input {...form.register("sku")} /></label><label>Size<Input {...form.register("size")} /></label>
        <label>Color<Input {...form.register("color")} /></label>
        <label>Price (BDT)<Input type="number" min="0" step="0.01" {...form.register("price_bdt",{valueAsNumber:true})} /></label>
      </>}
      <label>Stock<Input type="number" min="0" step="1" {...form.register("stock",{valueAsNumber:true})} /></label>
    </div>
    {Object.values(form.formState.errors).map((e,i) => <p key={i} className="admin-error" role="alert">{e.message}</p>)}
    {save.error && <p className="admin-error" role="alert">{save.error.message}</p>}
    <div className="admin-actions"><Button type="submit" disabled={save.isPending}>{stockOnly ? "Confirm stock" : "Save variant"}</Button><Button variant="outline" onClick={done}>Cancel</Button></div>
  </form>;
}
function VariantManager({ product, stockOnly = false }: { product: AdminProduct; stockOnly?: boolean }) {
  const [editing,setEditing] = useState<string | null>(null);
  return <section className="admin-section"><div className="admin-section-head"><h2>Variants & stock</h2>{!stockOnly && <Button size="sm" onClick={() => setEditing("new")}>Add variant</Button>}</div>
    {editing && <VariantEditor key={editing} productId={product.id} stockOnly={stockOnly} variant={product.product_variants.find(v => v.id === editing)} done={() => setEditing(null)} />}
    {!product.product_variants.length ? <AdminEmpty>No variants yet.</AdminEmpty> :
      <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>SKU</th><th>Size / color</th><th>Price</th><th>Stock</th><th>Confirmation</th><th></th></tr></thead>
        <tbody>{product.product_variants.map(v => <tr key={v.id}><td>{v.sku}</td><td>{v.size} / {v.color}</td><td>{formatBdt(v.price_bdt)}</td><td>{v.stock}</td>
          <td>{v.stock_confirmed ? "Confirmed" : "Needs confirmation"}</td>
          <td><Button size="sm" variant="outline" onClick={() => setEditing(v.id)}>{stockOnly ? "Update stock" : "Edit"}</Button></td></tr>)}</tbody></table></div>}
  </section>;
}
function ImageManager({product}:{product:AdminProduct}) {
  const [file,setFile] = useState<File | null>(null);
  const [inputKey,setInputKey] = useState(0);
  const refresh = useAdminRefresh();
  const upload = useMutation({mutationFn:() => {
    if (!file) throw new Error("Choose an image.");
    const next = Math.max(-1,...product.product_images.map(i => i.sort_order)) + 1;
    return uploadProductImage(product.id,file,next);
  }, onSuccess:() => {setFile(null);setInputKey(k => k+1);refresh();}});
  const remove = useMutation({
    mutationFn: (image: Tables<"product_images">) => deleteProductImage(product.id, image.id, image.storage_path),
    onSuccess: refresh,
  });
  return <section className="admin-section"><h2>Product images</h2><p>JPEG, PNG or WebP, up to 5 MB.</p>
    <div className="admin-image-list">{[...product.product_images].sort((a,b) => a.sort_order-b.sort_order).map(i =>
      <div key={i.id} className="space-y-1">
        <img src={imageUrl(i.storage_path)} alt={i.alt_text ?? product.name} />
        <Button type="button" size="sm" variant="outline" disabled={remove.isPending} onClick={() => remove.mutate(i)}>Remove</Button>
      </div>)}</div>
    <form className="admin-actions" onSubmit={e => {e.preventDefault();upload.mutate();}}>
      <input key={inputKey} type="file" accept="image/jpeg,image/png,image/webp" aria-label="Choose product image" onChange={e => setFile(e.target.files?.[0] ?? null)} />
      <Button type="submit" disabled={!file || upload.isPending}>Upload image</Button>
    </form>
    {upload.error && <p className="admin-error" role="alert">{upload.error.message}</p>}
    {remove.error && <p className="admin-error" role="alert">{remove.error.message}</p>}
    {upload.isSuccess && <p className="admin-note" role="status">Image uploaded.</p>}
  </section>;
}
export function ProductEditorPage() {
  const {id} = useParams();
  const { role } = useStaffRole();
  const stockOnly = role === "inventory_manager";
  const categories = useQuery({queryKey:["admin","categories"], queryFn:({signal}) => adminCategories(signal), enabled: !stockOnly});
  const product = useQuery({queryKey:["admin","product",id], queryFn:({signal}) => adminProduct(id!,signal), enabled:!!id});
  return <div className="admin-page">
    <AdminHeading title={stockOnly ? "Manage stock" : id ? "Edit product" : "Add product"} description={stockOnly ? "Confirm and update stock counts for this product’s variants." : "Save product details, add variants and images, then activate the product."}
      action={<Button asChild variant="outline"><Link to="/fitora/admin/products">Back to products</Link></Button>} />
    <AdminState loading={(!stockOnly && categories.isPending) || (!!id && product.isPending)} error={(!stockOnly ? categories.error : null) || (id ? product.error : null)}
      retry={() => {if(!stockOnly) void categories.refetch();if(id) void product.refetch();}}>
      {id && !product.data ? <AdminEmpty>Product not found.</AdminEmpty> : <>
        {!stockOnly && <ProductFormPanel key={id ?? "new"} product={product.data ?? undefined} categories={categories.data ?? []} />}
        {product.data && <><VariantManager product={product.data} stockOnly={stockOnly} />{!stockOnly && <ImageManager product={product.data} />}</>}
      </>}
    </AdminState>
  </div>;
}

