import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { adminCollections, deleteCollection, saveCollection } from "@/features/cms/cms-data";
import { adminProducts, slugify } from "./admin-data";
import { AdminEmpty, AdminHeading, AdminState, useAdminRefresh } from "./admin-ui";
import { MediaPickerButton } from "./media-picker";

const collectionTypes = ["custom", "women", "men", "seasonal", "featured", "new_arrivals", "best_sellers"] as const;

export function CollectionsAdminPage() {
  const refresh = useAdminRefresh();
  const collections = useQuery({ queryKey: ["admin", "collections"], queryFn: ({ signal }) => adminCollections(signal) });
  const products = useQuery({ queryKey: ["admin", "products"], queryFn: ({ signal }) => adminProducts(signal) });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [type, setType] = useState<string>("custom");
  const [imagePath, setImagePath] = useState("");
  const [sortOrder, setSortOrder] = useState(0);
  const [isActive, setIsActive] = useState(true);
  const [selectedProducts, setSelectedProducts] = useState<string[]>([]);

  function openNew() {
    setEditingId("new"); setName(""); setSlug(""); setDescription(""); setType("custom");
    setImagePath(""); setSortOrder(0); setIsActive(true); setSelectedProducts([]);
  }
  function openEdit(c: NonNullable<typeof collections.data>[number]) {
    setEditingId(c.id); setName(c.name); setSlug(c.slug); setDescription(c.description);
    setType(c.collection_type); setImagePath(c.image_path ?? ""); setSortOrder(c.sort_order);
    setIsActive(c.is_active); setSelectedProducts(c.product_ids);
  }
  const save = useMutation({
    mutationFn: () => saveCollection({
      name: name.trim(),
      slug: slug.trim() || slugify(name),
      description: description.trim(),
      collection_type: type,
      image_path: imagePath.trim() || null,
      sort_order: Number(sortOrder) || 0,
      is_active: isActive,
      seo_title: null,
      seo_description: null,
    }, selectedProducts, editingId === "new" ? undefined : editingId ?? undefined),
    onSuccess: () => { setEditingId(null); refresh(); },
  });
  const remove = useMutation({ mutationFn: deleteCollection, onSuccess: refresh });

  function toggleProduct(id: string) {
    setSelectedProducts(prev => prev.includes(id) ? prev.filter(p => p !== id) : [...prev, id]);
  }

  return <div className="admin-page">
    <AdminHeading title="Collections" description="Organize seasonal, featured, men, women, and custom product collections."
      action={<Button onClick={openNew}>Add collection</Button>} />
    {editingId && (
      <form className="admin-panel admin-form" onSubmit={e => { e.preventDefault(); save.mutate(); }}>
        <h2>{editingId === "new" ? "New collection" : "Edit collection"}</h2>
        <div className="admin-field-grid">
          <label>Name<Input required value={name} onChange={e => setName(e.target.value)} onBlur={() => { if (!slug) setSlug(slugify(name)); }} /></label>
          <label>Slug<Input required value={slug} onChange={e => setSlug(e.target.value)} /></label>
          <label>Type<select value={type} onChange={e => setType(e.target.value)}>{collectionTypes.map(t => <option key={t} value={t}>{t.replace("_", " ")}</option>)}</select></label>
          <label>Sort order<Input type="number" value={sortOrder} onChange={e => setSortOrder(Number(e.target.value))} /></label>
        </div>
        <div className="admin-actions">
          <label className="flex-1">Image path / URL (optional)<Input value={imagePath} onChange={e => setImagePath(e.target.value)} /></label>
          <MediaPickerButton onSelect={setImagePath} />
        </div>
        <label>Description<textarea rows={2} value={description} onChange={e => setDescription(e.target.value)} /></label>
        <label className="admin-checkbox"><input type="checkbox" checked={isActive} onChange={e => setIsActive(e.target.checked)} /> Visible on storefront</label>
        <div>
          <strong className="text-sm">Assigned products ({selectedProducts.length})</strong>
          <div className="mt-2 max-h-48 overflow-y-auto rounded border border-line p-2 space-y-1">
            {(products.data ?? []).map(p => (
              <label key={p.id} className="admin-checkbox font-normal">
                <input type="checkbox" checked={selectedProducts.includes(p.id)} onChange={() => toggleProduct(p.id)} /> {p.name}
              </label>
            ))}
          </div>
        </div>
        {save.error && <p className="admin-error" role="alert">{save.error.message}</p>}
        <div className="admin-actions">
          <Button type="submit" disabled={save.isPending}>{save.isPending ? "Saving…" : "Save collection"}</Button>
          <Button variant="outline" onClick={() => setEditingId(null)}>Cancel</Button>
        </div>
      </form>
    )}
    <AdminState loading={collections.isPending} error={collections.error} retry={() => void collections.refetch()}>
      {!collections.data?.length ? <AdminEmpty>No collections yet. Create a seasonal or featured collection.</AdminEmpty> : (
        <div className="admin-table-wrap"><table className="admin-table">
          <thead><tr><th>Name</th><th>Type</th><th>Products</th><th>Order</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>{collections.data.map(c => <tr key={c.id}>
            <td><strong>{c.name}</strong><br /><code className="text-xs">{c.slug}</code></td>
            <td>{c.collection_type.replace("_", " ")}</td>
            <td>{c.product_ids.length}</td>
            <td>{c.sort_order}</td>
            <td><span className={`admin-badge ${c.is_active ? "admin-badge-good" : "admin-badge-warn"}`}>{c.is_active ? "Active" : "Hidden"}</span></td>
            <td><div className="admin-actions">
              <Button size="sm" variant="outline" onClick={() => openEdit(c)}>Edit</Button>
              <Button size="sm" variant="ghost" disabled={remove.isPending} onClick={() => remove.mutate(c.id)}>Delete</Button>
            </div></td>
          </tr>)}</tbody>
        </table></div>
      )}
    </AdminState>
  </div>;
}
