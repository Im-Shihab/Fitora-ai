import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { adminCategories, saveCategory, slugify, type AdminCategory } from "./admin-data";
import { AdminEmpty, AdminHeading, AdminState, useAdminRefresh } from "./admin-ui";

const schema = z.object({
  name: z.string().trim().min(1,"Enter a category name."),
  slug: z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and hyphens."),
  is_active: z.boolean(),
});
type Form = z.infer<typeof schema>;
function CategoryForm({ category, done }: { category?: AdminCategory; done: () => void }) {
  const refresh = useAdminRefresh();
  const form = useForm<Form>({resolver:zodResolver(schema), defaultValues: category ?? {name:"",slug:"",is_active:true}});
  const save = useMutation({mutationFn:(value:Form) => saveCategory(value, category?.id), onSuccess:() => {refresh(); done();}});
  return <form className="admin-form admin-panel" onSubmit={form.handleSubmit(value => save.mutate(value))}>
    <h3>{category ? "Edit category" : "Create category"}</h3>
    <label>Name<Input {...form.register("name")} onBlur={() => { if (!form.getValues("slug")) form.setValue("slug",slugify(form.getValues("name"))); }} /></label>
    <label>Slug<Input {...form.register("slug")} /></label>
    {Object.values(form.formState.errors).map((e,i) => <p key={i} className="admin-error" role="alert">{e.message}</p>)}
    {save.error && <p className="admin-error" role="alert">{save.error.message}</p>}
    <div className="admin-actions"><Button type="submit" disabled={save.isPending}>Save category</Button><Button variant="outline" onClick={done}>Cancel</Button></div>
  </form>;
}
export function CategoriesAdminPage() {
  const categories = useQuery({queryKey:["admin","categories"], queryFn:({signal}) => adminCategories(signal)});
  const [editing, setEditing] = useState<string | null>(null);
  const refresh = useAdminRefresh();
  const archive = useMutation({mutationFn:(c:AdminCategory) => saveCategory({name:c.name,slug:c.slug,is_active:!c.is_active},c.id), onSuccess:refresh});
  return <div className="admin-page">
    <AdminHeading title="Categories" description="Create, edit and archive catalog categories."
      action={<Button onClick={() => setEditing("new")}>Add category</Button>} />
    {editing && <CategoryForm key={editing} category={categories.data?.find(c => c.id === editing)} done={() => setEditing(null)} />}
    {archive.error && <AdminState error={archive.error} />}
    <AdminState loading={categories.isPending} error={categories.error} retry={() => void categories.refetch()}>
      {!categories.data?.length ? <AdminEmpty>No categories yet.</AdminEmpty> :
        <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Name</th><th>Slug</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>{categories.data.map(c => <tr key={c.id}><td>{c.name}</td><td>{c.slug}</td><td>{c.is_active ? "Active" : "Archived"}</td>
            <td><div className="admin-actions"><Button size="sm" variant="outline" onClick={() => setEditing(c.id)}>Edit</Button>
              <Button size="sm" variant="ghost" disabled={archive.isPending} onClick={() => archive.mutate(c)}>{c.is_active ? "Archive" : "Restore"}</Button></div></td>
          </tr>)}</tbody></table></div>}
    </AdminState>
    <p className="admin-note">Archiving removes the category from the category list. Existing products keep their category.</p>
  </div>;
}

