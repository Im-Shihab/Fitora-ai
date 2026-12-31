import { useMemo, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Plus, Tags } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { imageUrl } from "@/features/catalog/catalog-data";
import { adminCategories, saveCategory, slugify, type AdminCategory } from "./admin-data";
import {
  AdminBadge, AdminEmpty, AdminHeading, AdminSearchInput, AdminState,
  AdminStatusTabs, useAdminRefresh,
} from "./admin-ui";
import { MediaPickerButton } from "./media-picker";

const schema = z.object({
  name: z.string().trim().min(1, "Enter a category name."),
  slug: z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and hyphens."),
  parent_id: z.string(),
  description: z.string(),
  image_path: z.string(),
  sort_order: z.number().int(),
  seo_title: z.string().max(160),
  seo_description: z.string().max(320),
  is_active: z.boolean(),
});
type Form = z.infer<typeof schema>;

function CategoryForm({ category, allCategories, done }: { category?: AdminCategory; allCategories: AdminCategory[]; done: () => void }) {
  const refresh = useAdminRefresh();
  const form = useForm<Form>({
    resolver: zodResolver(schema),
    defaultValues: category ? {
      name: category.name, slug: category.slug, parent_id: category.parent_id ?? "",
      description: category.description ?? "", image_path: category.image_path ?? "",
      sort_order: category.sort_order ?? 0, seo_title: category.seo_title ?? "",
      seo_description: category.seo_description ?? "", is_active: category.is_active,
    } : {
      name: "", slug: "", parent_id: "", description: "", image_path: "",
      sort_order: 0, seo_title: "", seo_description: "", is_active: true,
    },
  });
  const save = useMutation({
    mutationFn: (value: Form) => saveCategory({
      name: value.name,
      slug: value.slug,
      parent_id: value.parent_id || null,
      description: value.description.trim(),
      image_path: value.image_path.trim() || null,
      sort_order: value.sort_order,
      seo_title: value.seo_title.trim() || null,
      seo_description: value.seo_description.trim() || null,
      is_active: value.is_active,
    }, category?.id),
    onSuccess: () => { refresh(); done(); },
  });
  return (
    <form className="admin-form admin-panel" style={{ maxWidth: "100%" }} onSubmit={form.handleSubmit(value => save.mutate(value))}>
      <h3>{category ? "Edit category" : "Create category"}</h3>
      <div className="admin-field-grid">
        <label>Name<Input {...form.register("name")} onBlur={() => { if (!form.getValues("slug")) form.setValue("slug", slugify(form.getValues("name"))); }} /></label>
        <label>Slug<Input {...form.register("slug")} /></label>
        <label>Parent category (optional)<select {...form.register("parent_id")}>
          <option value="">None (top-level)</option>
          {allCategories.filter(c => c.id !== category?.id).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select></label>
        <label>Sort order<Input type="number" step="1" {...form.register("sort_order", { valueAsNumber: true })} /></label>
      </div>
      <label>Description<textarea rows={2} {...form.register("description")} /></label>
      <div className="admin-actions">
        <label className="flex-1">Image path / URL (optional)<Input {...form.register("image_path")} placeholder="cms/... or https://..." /></label>
        <MediaPickerButton onSelect={path => form.setValue("image_path", path, { shouldDirty: true })} />
      </div>
      <div className="admin-field-grid">
        <label>SEO title (optional)<Input maxLength={160} {...form.register("seo_title")} /></label>
        <label>SEO description (optional)<Input maxLength={320} {...form.register("seo_description")} /></label>
      </div>
      <label className="admin-checkbox"><input type="checkbox" {...form.register("is_active")} /> Visible in storefront</label>
      {Object.values(form.formState.errors).map((e, i) => <p key={i} className="admin-error" role="alert">{e.message}</p>)}
      {save.error && <p className="admin-error" role="alert">{save.error.message}</p>}
      <div className="admin-actions"><Button type="submit" disabled={save.isPending}>Save category</Button><Button variant="outline" onClick={done}>Cancel</Button></div>
    </form>
  );
}

export function CategoriesAdminPage() {
  const categories = useQuery({ queryKey: ["admin", "categories"], queryFn: ({ signal }) => adminCategories(signal) });
  const [editing, setEditing] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"all" | "active" | "archived">("all");
  const refresh = useAdminRefresh();
  const archive = useMutation({ mutationFn: (c: AdminCategory) => saveCategory({ name: c.name, slug: c.slug, is_active: !c.is_active }, c.id), onSuccess: refresh });

  const all = categories.data ?? [];
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return all.filter(c => {
      if (status === "active" && !c.is_active) return false;
      if (status === "archived" && c.is_active) return false;
      if (q && !`${c.name} ${c.slug}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [all, search, status]);

  return (
    <div className="admin-page">
      <AdminHeading
        title="Categories"
        description="Create, edit, order, nest, and archive catalog categories with SEO metadata."
        action={<Button onClick={() => setEditing("new")}><Plus size={15} /> Add category</Button>}
      />
      {editing && <CategoryForm key={editing} category={all.find(c => c.id === editing)} allCategories={all} done={() => setEditing(null)} />}

      <div className="adm-filter-card">
        <AdminSearchInput value={search} onChange={setSearch} placeholder="Search categories…" ariaLabel="Search categories" />
      </div>
      <AdminStatusTabs
        active={status}
        onChange={setStatus}
        ariaLabel="Filter categories by status"
        items={[
          { key: "all", label: "All", count: all.length },
          { key: "active", label: "Active", count: all.filter(c => c.is_active).length },
          { key: "archived", label: "Archived", count: all.filter(c => !c.is_active).length },
        ]}
      />

      {archive.error && <AdminState error={archive.error} />}
      <AdminState loading={categories.isPending} error={categories.error} retry={() => void categories.refetch()}>
        {!filtered.length ? <AdminEmpty>No matching categories found.</AdminEmpty> : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead><tr><th>Order</th><th>Category</th><th>Slug</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>
                {filtered.map(c => (
                  <tr key={c.id}>
                    <td className="tabular">{c.sort_order ?? 0}</td>
                    <td>
                      <div className="adm-cell-product">
                        {c.image_path ? (
                          <img src={imageUrl(c.image_path)} alt="" className="adm-thumb adm-thumb-sq" loading="lazy" />
                        ) : (
                          <span className="adm-thumb adm-thumb-sq" aria-hidden="true"><Tags size={14} /></span>
                        )}
                        <strong>{c.name}</strong>
                      </div>
                    </td>
                    <td><code>{c.slug}</code></td>
                    <td><AdminBadge tone={c.is_active ? "good" : "warn"}>{c.is_active ? "Active" : "Archived"}</AdminBadge></td>
                    <td>
                      <div className="admin-actions">
                        <Button size="sm" variant="outline" onClick={() => setEditing(c.id)}>Edit</Button>
                        <Button size="sm" variant="ghost" disabled={archive.isPending} onClick={() => archive.mutate(c)}>{c.is_active ? "Archive" : "Restore"}</Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </AdminState>
      <p className="admin-note" style={{ marginTop: 10 }}>Archiving hides the category from storefront menus while keeping existing products intact.</p>
    </div>
  );
}
