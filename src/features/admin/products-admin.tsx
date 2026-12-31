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
import { adminCategories, adminProduct, adminProducts, archiveProduct, saveProduct, saveVariant, slugify, uploadProductImage, type AdminCategory, type AdminProduct } from "./admin-data";
import { AdminEmpty, AdminHeading, AdminState, useAdminRefresh } from "./admin-ui";

export function ProductsAdminPage() {
  const products = useQuery({queryKey:["admin","products"], queryFn:({signal}) => adminProducts(signal)});
  const [search, setSearch] = useState("");
  const refresh = useAdminRefresh();
  const archive = useMutation({mutationFn:({id,active}:{id:string;active:boolean}) => archiveProduct(id,active), onSuccess:refresh});
  const filtered = products.data?.filter(p => (p.name + " " + p.slug).toLowerCase().includes(search.toLowerCase())) ?? [];
  return <div className="admin-page">
    <AdminHeading title="Products" description="Manage product details, variants and availability."
      action={<Button asChild><Link to="/fitora/admin/products/new">Add product</Link></Button>} />
    <Input className="admin-search" type="search" placeholder="Search products" aria-label="Search products" value={search} onChange={e => setSearch(e.target.value)} />
    {archive.error && <AdminState error={archive.error} />}
    <AdminState loading={products.isPending} error={products.error} retry={() => void products.refetch()}>
      {!filtered.length ? <AdminEmpty>No matching products.</AdminEmpty> :
        <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Product</th><th>Category</th><th>Variants</th><th>Stock</th><th>Inventory confirmation</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>{filtered.map(p => <tr key={p.id}><td><Link to={`/fitora/admin/products/${p.id}/edit`}>{p.name}</Link></td>
            <td>{p.categories?.name ?? "—"}</td><td>{p.product_variants.length}</td><td>{p.product_variants.reduce((s,v) => s+v.stock,0)}</td>
            <td>{!p.product_variants.length ? "No variants" : p.product_variants.every(v=>v.stock_confirmed) ? "Confirmed" : "Needs confirmation"}</td>
            <td>{p.is_active ? "Active" : "Archived"}</td><td><div className="admin-actions">
              <Button asChild size="sm" variant="outline"><Link to={`/fitora/admin/products/${p.id}/edit`}>Edit</Link></Button>
              <Button size="sm" variant="ghost" disabled={archive.isPending} onClick={() => archive.mutate({id:p.id,active:!p.is_active})}>{p.is_active ? "Archive" : "Restore"}</Button>
            </div></td></tr>)}</tbody></table></div>}
    </AdminState>
  </div>;
}
const slugSchema = z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and hyphens.");
const productSchema = z.object({
  name:z.string().trim().min(1,"Enter a product name."), slug:slugSchema, description:z.string(),
  model_path:z.string().trim().refine(value => !value || /\.glb$/i.test(value), "Enter a GLB storage path or leave it empty."),
  category_id:z.string().min(1,"Choose a category."), is_active:z.boolean(),
});
type ProductForm = z.infer<typeof productSchema>;
function ProductFormPanel({ product, categories }: { product?: AdminProduct; categories: AdminCategory[] }) {
  const navigate = useNavigate();
  const refresh = useAdminRefresh();
  const form = useForm<ProductForm>({resolver:zodResolver(productSchema), defaultValues: product ? {
    name:product.name, slug:product.slug, description:product.description, category_id:product.category_id, is_active:product.is_active,
    model_path:product.model_path ?? "",
  } : {name:"",slug:"",description:"",category_id:"",is_active:false,model_path:""}});
  const save = useMutation({mutationFn:(value:ProductForm) => saveProduct({...value, model_path:value.model_path || null},product?.id), onSuccess:(id) => {
    refresh(); if (!product) navigate(`/fitora/admin/products/${id}/edit`, {replace:true});
  }});
  return <form className="admin-form admin-panel" onSubmit={form.handleSubmit(value => save.mutate(value))}>
    <h2>Product details</h2>
    <label>Name<Input {...form.register("name")} onBlur={() => {
      if (!form.getValues("slug")) form.setValue("slug",slugify(form.getValues("name")));
    }} /></label>
    <label>Slug<Input {...form.register("slug")} /></label>
    <label>Category<select {...form.register("category_id")}><option value="">Choose a category</option>
      {categories.filter(c => c.is_active || c.id === product?.category_id).map(c => <option key={c.id} value={c.id}>{c.name}{!c.is_active ? " (archived)" : ""}</option>)}
    </select></label>
    <label>Description<textarea rows={4} {...form.register("description")} /></label>
      <label>GLB storage path (optional)<Input placeholder="models/style.glb" {...form.register("model_path")} /></label>
      <p className="admin-note">Use an existing GLB object in the product-images bucket.</p>
    <label className="admin-checkbox"><input type="checkbox" {...form.register("is_active")} /> Active in storefront</label>
    {Object.values(form.formState.errors).map((e,i) => <p key={i} className="admin-error" role="alert">{e.message}</p>)}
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
function VariantEditor({productId, variant, done}:{productId:string; variant?:Tables<"product_variants">; done:()=>void}) {
  const refresh = useAdminRefresh();
  const form = useForm<VariantForm>({resolver:zodResolver(variantSchema), defaultValues:variant ?? {sku:"",size:"",color:"",price_bdt:0,stock:0}});
  const save = useMutation({mutationFn:(value:VariantForm) => saveVariant(productId,value,variant?.id), onSuccess:() => {refresh();done();}});
  return <form className="admin-form admin-panel" onSubmit={form.handleSubmit(value => save.mutate(value))}>
    <h3>{variant ? "Edit variant" : "Add variant"}</h3>
    <p className="admin-note">Saving confirms this exact stock quantity. Enter 0 when the variant is confirmed out of stock.</p>
    <div className="admin-field-grid">
      <label>SKU<Input {...form.register("sku")} /></label><label>Size<Input {...form.register("size")} /></label>
      <label>Color<Input {...form.register("color")} /></label>
      <label>Price (BDT)<Input type="number" min="0" step="0.01" {...form.register("price_bdt",{valueAsNumber:true})} /></label>
      <label>Stock<Input type="number" min="0" step="1" {...form.register("stock",{valueAsNumber:true})} /></label>
    </div>
    {Object.values(form.formState.errors).map((e,i) => <p key={i} className="admin-error" role="alert">{e.message}</p>)}
    {save.error && <p className="admin-error" role="alert">{save.error.message}</p>}
    <div className="admin-actions"><Button type="submit" disabled={save.isPending}>Save variant</Button><Button variant="outline" onClick={done}>Cancel</Button></div>
  </form>;
}
function VariantManager({ product }: { product: AdminProduct }) {
  const [editing,setEditing] = useState<string | null>(null);
  return <section className="admin-section"><div className="admin-section-head"><h2>Variants & stock</h2><Button size="sm" onClick={() => setEditing("new")}>Add variant</Button></div>
    {editing && <VariantEditor key={editing} productId={product.id} variant={product.product_variants.find(v => v.id === editing)} done={() => setEditing(null)} />}
    {!product.product_variants.length ? <AdminEmpty>No variants yet.</AdminEmpty> :
      <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>SKU</th><th>Size / color</th><th>Price</th><th>Stock</th><th>Confirmation</th><th></th></tr></thead>
        <tbody>{product.product_variants.map(v => <tr key={v.id}><td>{v.sku}</td><td>{v.size} / {v.color}</td><td>{formatBdt(v.price_bdt)}</td><td>{v.stock}</td>
          <td>{v.stock_confirmed ? "Confirmed" : "Needs confirmation"}</td>
          <td><Button size="sm" variant="outline" onClick={() => setEditing(v.id)}>Edit</Button></td></tr>)}</tbody></table></div>}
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
  return <section className="admin-section"><h2>Product images</h2><p>JPEG, PNG or WebP, up to 5 MB.</p>
    <div className="admin-image-list">{[...product.product_images].sort((a,b) => a.sort_order-b.sort_order).map(i =>
      <img key={i.id} src={imageUrl(i.storage_path)} alt={i.alt_text ?? product.name} />)}</div>
    <form className="admin-actions" onSubmit={e => {e.preventDefault();upload.mutate();}}>
      <input key={inputKey} type="file" accept="image/jpeg,image/png,image/webp" aria-label="Choose product image" onChange={e => setFile(e.target.files?.[0] ?? null)} />
      <Button type="submit" disabled={!file || upload.isPending}>Upload image</Button>
    </form>
    {upload.error && <p className="admin-error" role="alert">{upload.error.message}</p>}
    {upload.isSuccess && <p className="admin-note" role="status">Image uploaded.</p>}
  </section>;
}
export function ProductEditorPage() {
  const {id} = useParams();
  const categories = useQuery({queryKey:["admin","categories"], queryFn:({signal}) => adminCategories(signal)});
  const product = useQuery({queryKey:["admin","product",id], queryFn:({signal}) => adminProduct(id!,signal), enabled:!!id});
  return <div className="admin-page">
    <AdminHeading title={id ? "Edit product" : "Add product"} description="Save product details, add variants and images, then activate the product."
      action={<Button asChild variant="outline"><Link to="/fitora/admin/products">Back to products</Link></Button>} />
    <AdminState loading={categories.isPending || (!!id && product.isPending)} error={categories.error || (id ? product.error : null)}
      retry={() => {void categories.refetch();if(id) void product.refetch();}}>
      {id && !product.data ? <AdminEmpty>Product not found.</AdminEmpty> : <>
        <ProductFormPanel key={id ?? "new"} product={product.data ?? undefined} categories={categories.data ?? []} />
        {product.data && <><VariantManager product={product.data} /><ImageManager product={product.data} /></>}
      </>}
    </AdminState>
  </div>;
}

