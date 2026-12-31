import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { imageUrl } from "@/features/catalog/catalog-data";
import {
  adminCmsPages,
  adminHomepageSections,
  adminMediaAssets,
  adminNavigationItems,
  deleteCmsPage,
  deleteHomepageSection,
  deleteMediaAsset,
  deleteNavigationItem,
  saveCmsPage,
  saveHomepageSection,
  saveNavigationItem,
  uploadMediaAsset,
  type CmsPage,
  type HomepageSection,
  type NavigationItem,
} from "@/features/cms/cms-data";
import { slugify } from "./admin-data";
import { AdminBadge, AdminConfirmDialog, AdminEmpty, AdminHeading, AdminState } from "./admin-ui";
import { MediaPickerButton } from "./media-picker";

type Tab = "homepage" | "pages" | "navigation" | "media";

function HomepageTab() {
  const qc = useQueryClient();
  const sections = useQuery({ queryKey: ["admin", "homepage-sections"], queryFn: ({ signal }) => adminHomepageSections(signal) });
  const [editing, setEditing] = useState<string | null>(null);
  const [form, setForm] = useState({
    section_key: "", section_type: "promo", title: "", subtitle: "", body: "",
    image_path: "", cta_label: "", cta_url: "", sort_order: 50, is_visible: true,
  });
  function openNew() {
    setEditing("new");
    setForm({ section_key: "", section_type: "promo", title: "", subtitle: "", body: "", image_path: "", cta_label: "", cta_url: "", sort_order: 50, is_visible: true });
  }
  function openEdit(s: HomepageSection) {
    setEditing(s.id);
    setForm({
      section_key: s.section_key, section_type: s.section_type, title: s.title, subtitle: s.subtitle, body: s.body,
      image_path: s.image_path ?? "", cta_label: s.cta_label ?? "", cta_url: s.cta_url ?? "", sort_order: s.sort_order, is_visible: s.is_visible,
    });
  }
  const save = useMutation({
    mutationFn: () => saveHomepageSection({
      section_key: form.section_key.trim() || slugify(form.title),
      section_type: form.section_type,
      title: form.title,
      subtitle: form.subtitle,
      body: form.body,
      image_path: form.image_path.trim() || null,
      cta_label: form.cta_label.trim() || null,
      cta_url: form.cta_url.trim() || null,
      config: {},
      sort_order: Number(form.sort_order) || 0,
      is_visible: form.is_visible,
    }, editing === "new" ? undefined : editing ?? undefined),
    onSuccess: () => { setEditing(null); void qc.invalidateQueries({ queryKey: ["admin", "homepage-sections"] }); void qc.invalidateQueries({ queryKey: ["cms"] }); },
  });
  const del = useMutation({
    mutationFn: deleteHomepageSection,
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ["admin", "homepage-sections"] }); void qc.invalidateQueries({ queryKey: ["cms"] }); },
  });

  return <section className="admin-section">
    <div className="admin-section-head">
      <div><h2>Homepage sections</h2><p className="admin-note">Control hero banners, headlines, CTAs, promos, visibility, and display order.</p></div>
      <Button onClick={openNew}>Add section</Button>
    </div>
    {editing && (
      <form className="admin-panel admin-form" onSubmit={e => { e.preventDefault(); save.mutate(); }}>
        <h3>{editing === "new" ? "New homepage section" : "Edit section"}</h3>
        <div className="admin-field-grid">
          <label>Section key<Input required value={form.section_key} onChange={e => setForm({ ...form, section_key: e.target.value })} placeholder="summer-banner" /></label>
          <label>Type<select value={form.section_type} onChange={e => setForm({ ...form, section_type: e.target.value })}>
            {["hero", "categories", "new_arrivals", "men_edit", "featured_products", "collection", "promo", "editorial"].map(t => <option key={t} value={t}>{t.replace("_", " ")}</option>)}
          </select></label>
          <label>Subtitle / kicker<Input value={form.subtitle} onChange={e => setForm({ ...form, subtitle: e.target.value })} /></label>
          <label>Sort order<Input type="number" value={form.sort_order} onChange={e => setForm({ ...form, sort_order: Number(e.target.value) })} /></label>
        </div>
        <label>Headline<Input required value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} /></label>
        <label>Body copy<textarea rows={3} value={form.body} onChange={e => setForm({ ...form, body: e.target.value })} /></label>
        <div className="admin-actions">
          <label className="flex-1">Image path / URL (optional)<Input value={form.image_path} onChange={e => setForm({ ...form, image_path: e.target.value })} placeholder="/fitora-virtual-fitting-studio.png or cms/..." /></label>
          <MediaPickerButton onSelect={path => setForm(prev => ({ ...prev, image_path: path }))} />
        </div>
        <div className="admin-field-grid">
          <label>CTA label<Input value={form.cta_label} onChange={e => setForm({ ...form, cta_label: e.target.value })} /></label>
          <label>CTA URL<Input value={form.cta_url} onChange={e => setForm({ ...form, cta_url: e.target.value })} placeholder="/fitora/shop" /></label>
        </div>
        <label className="admin-checkbox"><input type="checkbox" checked={form.is_visible} onChange={e => setForm({ ...form, is_visible: e.target.checked })} /> Visible on homepage</label>
        {save.error && <p className="admin-error" role="alert">{save.error.message}</p>}
        <div className="admin-actions"><Button type="submit" disabled={save.isPending}>Save section</Button><Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button></div>
      </form>
    )}
    <AdminState loading={sections.isPending} error={sections.error} retry={() => void sections.refetch()}>
      {!sections.data?.length ? <AdminEmpty>No homepage sections yet.</AdminEmpty> : (
        <div className="admin-table-wrap"><table className="admin-table">
          <thead><tr><th>Order</th><th>Key</th><th>Type</th><th>Headline</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>{sections.data.map(s => <tr key={s.id}>
            <td>{s.sort_order}</td><td><code>{s.section_key}</code></td><td>{s.section_type}</td><td>{s.title}</td>
            <td><AdminBadge tone={s.is_visible ? "good" : "warn"}>{s.is_visible ? "Visible" : "Hidden"}</AdminBadge></td>
            <td><div className="admin-actions"><Button size="sm" variant="outline" onClick={() => openEdit(s)}>Edit</Button>
              <AdminConfirmDialog title="Delete homepage section?" description={`Remove "${s.title}" from the homepage layout?`} confirmLabel="Delete" disabled={del.isPending} onConfirm={() => del.mutate(s.id)} trigger={<Button size="sm" variant="ghost">Delete</Button>} />
            </div></td>
          </tr>)}</tbody>
        </table></div>
      )}
    </AdminState>
  </section>;
}

function PagesTab() {
  const qc = useQueryClient();
  const pages = useQuery({ queryKey: ["admin", "cms-pages"], queryFn: ({ signal }) => adminCmsPages(signal) });
  const [editing, setEditing] = useState<string | null>(null);
  const [form, setForm] = useState({ title: "", slug: "", page_type: "custom", content: "", is_published: false, seo_title: "", seo_description: "" });
  function openNew() {
    setEditing("new");
    setForm({ title: "", slug: "", page_type: "custom", content: "", is_published: false, seo_title: "", seo_description: "" });
  }
  function openEdit(p: CmsPage) {
    setEditing(p.id);
    setForm({ title: p.title, slug: p.slug, page_type: p.page_type, content: p.content, is_published: p.is_published, seo_title: p.seo_title ?? "", seo_description: p.seo_description ?? "" });
  }
  const save = useMutation({
    mutationFn: () => saveCmsPage({
      title: form.title.trim(), slug: form.slug.trim() || slugify(form.title), page_type: form.page_type,
      content: form.content, is_published: form.is_published,
      seo_title: form.seo_title.trim() || null, seo_description: form.seo_description.trim() || null,
    }, editing === "new" ? undefined : editing ?? undefined),
    onSuccess: () => { setEditing(null); void qc.invalidateQueries({ queryKey: ["admin", "cms-pages"] }); void qc.invalidateQueries({ queryKey: ["cms"] }); },
  });
  const del = useMutation({
    mutationFn: deleteCmsPage,
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ["admin", "cms-pages"] }); void qc.invalidateQueries({ queryKey: ["cms"] }); },
  });

  return <section className="admin-section">
    <div className="admin-section-head">
      <div><h2>Content pages</h2><p className="admin-note">Manage About, Contact, Shipping, Return, Privacy, Terms, and custom pages.</p></div>
      <Button onClick={openNew}>Add page</Button>
    </div>
    {editing && (
      <form className="admin-panel admin-form" onSubmit={e => { e.preventDefault(); save.mutate(); }}>
        <h3>{editing === "new" ? "New content page" : "Edit page"}</h3>
        <div className="admin-field-grid">
          <label>Title<Input required value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} onBlur={() => { if (!form.slug) setForm({ ...form, slug: slugify(form.title) }); }} /></label>
          <label>Slug<Input required value={form.slug} onChange={e => setForm({ ...form, slug: e.target.value })} /></label>
          <label>Type<select value={form.page_type} onChange={e => setForm({ ...form, page_type: e.target.value })}>
            {["about", "contact", "shipping", "returns", "privacy", "terms", "custom"].map(t => <option key={t} value={t}>{t}</option>)}
          </select></label>
        </div>
        <label>Content<textarea rows={7} value={form.content} onChange={e => setForm({ ...form, content: e.target.value })} /></label>
        <div className="admin-field-grid">
          <label>SEO title (optional)<Input maxLength={160} value={form.seo_title} onChange={e => setForm({ ...form, seo_title: e.target.value })} /></label>
          <label>SEO description (optional)<Input maxLength={320} value={form.seo_description} onChange={e => setForm({ ...form, seo_description: e.target.value })} /></label>
        </div>
        <label className="admin-checkbox"><input type="checkbox" checked={form.is_published} onChange={e => setForm({ ...form, is_published: e.target.checked })} /> Published at <code>/fitora/pages/{form.slug || "slug"}</code></label>
        {save.error && <p className="admin-error" role="alert">{save.error.message}</p>}
        <div className="admin-actions"><Button type="submit" disabled={save.isPending}>Save page</Button><Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button></div>
      </form>
    )}
    <AdminState loading={pages.isPending} error={pages.error} retry={() => void pages.refetch()}>
      {!pages.data?.length ? <AdminEmpty>No content pages yet.</AdminEmpty> : (
        <div className="admin-table-wrap"><table className="admin-table">
          <thead><tr><th>Title</th><th>URL</th><th>Type</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>{pages.data.map(p => <tr key={p.id}>
            <td>{p.title}</td><td><code>/fitora/pages/{p.slug}</code></td><td>{p.page_type}</td>
            <td><AdminBadge tone={p.is_published ? "good" : "warn"}>{p.is_published ? "Published" : "Draft"}</AdminBadge></td>
            <td><div className="admin-actions"><Button size="sm" variant="outline" onClick={() => openEdit(p)}>Edit</Button>
              <AdminConfirmDialog title="Delete content page?" description={`Delete "${p.title}" (/fitora/pages/${p.slug})?`} confirmLabel="Delete" disabled={del.isPending} onConfirm={() => del.mutate(p.id)} trigger={<Button size="sm" variant="ghost">Delete</Button>} />
            </div></td>
          </tr>)}</tbody>
        </table></div>
      )}
    </AdminState>
  </section>;
}

function NavigationTab() {
  const qc = useQueryClient();
  const items = useQuery({ queryKey: ["admin", "navigation-items"], queryFn: ({ signal }) => adminNavigationItems(signal) });
  const [editing, setEditing] = useState<string | null>(null);
  const [form, setForm] = useState({ location: "header", label: "", href: "/fitora/shop", sort_order: 10, is_visible: true, open_in_new_tab: false });
  function openNew() {
    setEditing("new");
    setForm({ location: "header", label: "", href: "/fitora/shop", sort_order: 10, is_visible: true, open_in_new_tab: false });
  }
  function openEdit(item: NavigationItem) {
    setEditing(item.id);
    setForm({ location: item.location, label: item.label, href: item.href, sort_order: item.sort_order, is_visible: item.is_visible, open_in_new_tab: item.open_in_new_tab });
  }
  const save = useMutation({
    mutationFn: () => saveNavigationItem(form, editing === "new" ? undefined : editing ?? undefined),
    onSuccess: () => { setEditing(null); void qc.invalidateQueries({ queryKey: ["admin", "navigation-items"] }); void qc.invalidateQueries({ queryKey: ["cms"] }); },
  });
  const del = useMutation({
    mutationFn: deleteNavigationItem,
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ["admin", "navigation-items"] }); void qc.invalidateQueries({ queryKey: ["cms"] }); },
  });

  return <section className="admin-section">
    <div className="admin-section-head">
      <div><h2>Navigation menus</h2><p className="admin-note">Edit header and footer menu labels, URLs, order, and visibility.</p></div>
      <Button onClick={openNew}>Add link</Button>
    </div>
    {editing && (
      <form className="admin-panel admin-form" onSubmit={e => { e.preventDefault(); save.mutate(); }}>
        <h3>{editing === "new" ? "New menu link" : "Edit menu link"}</h3>
        <div className="admin-field-grid">
          <label>Location<select value={form.location} onChange={e => setForm({ ...form, location: e.target.value })}>
            <option value="header">Header</option><option value="footer_shop">Footer · Shop</option><option value="footer_care">Footer · Care</option><option value="footer_policies">Footer · Policies</option>
          </select></label>
          <label>Sort order<Input type="number" value={form.sort_order} onChange={e => setForm({ ...form, sort_order: Number(e.target.value) })} /></label>
          <label>Label<Input required value={form.label} onChange={e => setForm({ ...form, label: e.target.value })} /></label>
          <label>Destination URL<Input required value={form.href} onChange={e => setForm({ ...form, href: e.target.value })} /></label>
        </div>
        <label className="admin-checkbox"><input type="checkbox" checked={form.is_visible} onChange={e => setForm({ ...form, is_visible: e.target.checked })} /> Visible</label>
        <label className="admin-checkbox"><input type="checkbox" checked={form.open_in_new_tab} onChange={e => setForm({ ...form, open_in_new_tab: e.target.checked })} /> Open in new tab</label>
        {save.error && <p className="admin-error" role="alert">{save.error.message}</p>}
        <div className="admin-actions"><Button type="submit" disabled={save.isPending}>Save link</Button><Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button></div>
      </form>
    )}
    <AdminState loading={items.isPending} error={items.error} retry={() => void items.refetch()}>
      {!items.data?.length ? <AdminEmpty>No navigation items configured.</AdminEmpty> : (
        <div className="admin-table-wrap"><table className="admin-table">
          <thead><tr><th>Location</th><th>Order</th><th>Label</th><th>Destination</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>{items.data.map(item => <tr key={item.id}>
            <td>{item.location}</td><td>{item.sort_order}</td><td>{item.label}</td><td><code>{item.href}</code></td>
            <td><AdminBadge tone={item.is_visible ? "good" : "warn"}>{item.is_visible ? "Visible" : "Hidden"}</AdminBadge></td>
            <td><div className="admin-actions"><Button size="sm" variant="outline" onClick={() => openEdit(item)}>Edit</Button>
              <AdminConfirmDialog title="Delete menu link?" description={`Remove "${item.label}" from ${item.location} navigation?`} confirmLabel="Delete" disabled={del.isPending} onConfirm={() => del.mutate(item.id)} trigger={<Button size="sm" variant="ghost">Delete</Button>} />
            </div></td>
          </tr>)}</tbody>
        </table></div>
      )}
    </AdminState>
  </section>;
}

function MediaTab() {
  const qc = useQueryClient();
  const assets = useQuery({ queryKey: ["admin", "media-assets"], queryFn: ({ signal }) => adminMediaAssets(signal) });
  const [file, setFile] = useState<File | null>(null);
  const [altText, setAltText] = useState("");
  const [copied, setCopied] = useState("");
  const upload = useMutation({
    mutationFn: () => { if (!file) throw new Error("Choose an image."); return uploadMediaAsset(file, altText); },
    onSuccess: () => { setFile(null); setAltText(""); void qc.invalidateQueries({ queryKey: ["admin", "media-assets"] }); },
  });
  const del = useMutation({
    mutationFn: deleteMediaAsset,
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["admin", "media-assets"] }),
  });

  return <section className="admin-section">
    <h2>Media library</h2>
    <p className="admin-note">Upload JPEG, PNG, or WebP images (up to 5 MB) for banners, categories, collections, and CMS pages.</p>
    <form className="admin-panel admin-form" onSubmit={e => { e.preventDefault(); upload.mutate(); }}>
      <div className="admin-field-grid">
        <label>Image file<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => setFile(e.target.files?.[0] ?? null)} /></label>
        <label>Alt text<Input value={altText} onChange={e => setAltText(e.target.value)} placeholder="Describe the image" /></label>
      </div>
      {upload.error && <p className="admin-error" role="alert">{upload.error.message}</p>}
      <Button type="submit" disabled={!file || upload.isPending}>{upload.isPending ? "Uploading…" : "Upload asset"}</Button>
    </form>
    <AdminState loading={assets.isPending} error={assets.error} retry={() => void assets.refetch()}>
      {!assets.data?.length ? <AdminEmpty>No uploaded media assets yet.</AdminEmpty> : (
        <div className="admin-media-grid">{assets.data.map(asset => (
          <article key={asset.id} className="admin-media-card">
            <img src={imageUrl(asset.storage_path)} alt={asset.alt_text || asset.file_name} loading="lazy" />
            <small title={asset.storage_path}>{asset.file_name}</small>
            <small>{Math.round(asset.size_bytes / 1024)} KB</small>
            <div className="admin-actions">
              <Button size="sm" variant="outline" onClick={() => { void navigator.clipboard?.writeText(asset.storage_path); setCopied(asset.id); }}>
                {copied === asset.id ? "Copied" : "Copy path"}
              </Button>
              <AdminConfirmDialog title="Delete media asset?" description={`Permanently delete "${asset.file_name}" from storage?`} confirmLabel="Delete" disabled={del.isPending} onConfirm={() => del.mutate(asset)} trigger={<Button size="sm" variant="ghost">Delete</Button>} />
            </div>
          </article>
        ))}</div>
      )}
    </AdminState>
  </section>;
}

export function CmsAdminPage() {
  const [tab, setTab] = useState<Tab>("homepage");
  return <div className="admin-page">
    <AdminHeading title="Website CMS" description="Manage homepage sections, policy and landing pages, navigation menus, and media assets." />
    <div className="admin-tabs" role="tablist">
      {([["homepage", "Homepage"], ["pages", "Content pages"], ["navigation", "Navigation"], ["media", "Media library"]] as [Tab, string][]).map(([key, label]) => (
        <button key={key} type="button" className="admin-tab" aria-pressed={tab === key} onClick={() => setTab(key)}>{label}</button>
      ))}
    </div>
    {tab === "homepage" && <HomepageTab />}
    {tab === "pages" && <PagesTab />}
    {tab === "navigation" && <NavigationTab />}
    {tab === "media" && <MediaTab />}
  </div>;
}
