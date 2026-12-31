import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  adminSaveSetting,
  defaultAnnouncement,
  defaultCheckoutConfig,
  defaultSeoDefaults,
  defaultSocialLinks,
  defaultStoreInfo,
  defaultTryOnConfig,
  fetchPublicSettings,
  type AnnouncementSetting,
  type CheckoutConfigSetting,
  type SeoDefaultsSetting,
  type SocialLinksSetting,
  type StoreInfoSetting,
  type TryOnConfigSetting,
} from "@/features/cms/cms-data";
import { AdminBadge, AdminHeading } from "./admin-ui";

type SettingsTab = "general" | "try-on" | "checkout" | "social" | "seo";

export function SettingsAdminPage() {
  const qc = useQueryClient();
  const [tab, setTab] = useState<SettingsTab>("general");
  const settings = useQuery({ queryKey: ["cms", "settings"], queryFn: ({ signal }) => fetchPublicSettings(signal) });
  const [info, setInfo] = useState<StoreInfoSetting>(defaultStoreInfo);
  const [banner, setBanner] = useState<AnnouncementSetting>(defaultAnnouncement);
  const [social, setSocial] = useState<SocialLinksSetting>(defaultSocialLinks);
  const [checkout, setCheckout] = useState<CheckoutConfigSetting>(defaultCheckoutConfig);
  const [seo, setSeo] = useState<SeoDefaultsSetting>(defaultSeoDefaults);
  const [tryOn, setTryOn] = useState<TryOnConfigSetting>(defaultTryOnConfig);
  const [savedMsg, setSavedMsg] = useState("");

  useEffect(() => {
    const data = settings.data;
    if (!data) return;
    if (data.store_info) setInfo({ ...defaultStoreInfo, ...(data.store_info as Partial<StoreInfoSetting>) });
    if (data.announcement_bar) setBanner({ ...defaultAnnouncement, ...(data.announcement_bar as Partial<AnnouncementSetting>) });
    if (data.social_links) setSocial({ ...defaultSocialLinks, ...(data.social_links as Partial<SocialLinksSetting>) });
    if (data.checkout_config) setCheckout({ ...defaultCheckoutConfig, ...(data.checkout_config as Partial<CheckoutConfigSetting>) });
    if (data.seo_defaults) setSeo({ ...defaultSeoDefaults, ...(data.seo_defaults as Partial<SeoDefaultsSetting>) });
    if (data.try_on_config) setTryOn({ ...defaultTryOnConfig, ...(data.try_on_config as Partial<TryOnConfigSetting>) });
  }, [settings.data]);

  const save = useMutation({
    mutationFn: async ({ key, value }: { key: string; value: Record<string, string | number | boolean> }) => {
      await adminSaveSetting(key, value, true);
    },
    onSuccess: (_, vars) => {
      setSavedMsg(`Saved ${vars.key.replace("_", " ")}.`);
      void qc.invalidateQueries({ queryKey: ["cms", "settings"] });
    },
  });

  return (
    <div className="admin-page">
      <AdminHeading
        title="Store settings"
        description="Public storefront configuration, announcements, Virtual Try-On status, checkout notices, and SEO defaults. Never enter private API keys or gateway secrets here."
      />

      <div className="admin-tabs" role="tablist" aria-label="Settings sections">
        {([
          ["general", "Store & announcement"],
          ["try-on", "Virtual Try-On"],
          ["checkout", "Checkout & payment"],
          ["social", "Social links"],
          ["seo", "SEO defaults"],
        ] as [SettingsTab, string][]).map(([key, label]) => (
          <button key={key} type="button" className="admin-tab" aria-pressed={tab === key} onClick={() => setTab(key)}>{label}</button>
        ))}
      </div>

      {savedMsg && <p className="admin-note" role="status" style={{ color: "var(--adm-good)", marginBottom: 10 }}>{savedMsg}</p>}
      {save.error && <p className="admin-error" role="alert">{save.error.message}</p>}

      {tab === "general" && (
        <>
          <form className="admin-panel admin-form" style={{ maxWidth: "100%" }} onSubmit={e => { e.preventDefault(); save.mutate({ key: "store_info", value: info }); }}>
            <h2>Store identity</h2>
            <div className="admin-field-grid">
              <label>Store name<Input value={info.name} onChange={e => setInfo({ ...info, name: e.target.value })} /></label>
              <label>Currency<Input value={info.currency} onChange={e => setInfo({ ...info, currency: e.target.value })} /></label>
              <label>Contact email<Input type="email" value={info.contactEmail} onChange={e => setInfo({ ...info, contactEmail: e.target.value })} /></label>
              <label>Contact phone<Input value={info.contactPhone} onChange={e => setInfo({ ...info, contactPhone: e.target.value })} /></label>
            </div>
            <label>Tagline<Input value={info.tagline} onChange={e => setInfo({ ...info, tagline: e.target.value })} /></label>
            <label>Address<Input value={info.address} onChange={e => setInfo({ ...info, address: e.target.value })} /></label>
            <label className="admin-checkbox"><input type="checkbox" checked={info.storeAvailable} onChange={e => setInfo({ ...info, storeAvailable: e.target.checked })} /> Storefront open for orders</label>
            <Button type="submit" disabled={save.isPending}>Save identity</Button>
          </form>

          <form className="admin-panel admin-form" style={{ maxWidth: "100%" }} onSubmit={e => { e.preventDefault(); save.mutate({ key: "announcement_bar", value: banner }); }}>
            <h2>Announcement bar</h2>
            <label className="admin-checkbox"><input type="checkbox" checked={banner.enabled} onChange={e => setBanner({ ...banner, enabled: e.target.checked })} /> Show top announcement bar</label>
            <div className="admin-field-grid">
              <label>Primary text<Input value={banner.text} onChange={e => setBanner({ ...banner, text: e.target.value })} /></label>
              <label>Secondary text<Input value={banner.secondaryText} onChange={e => setBanner({ ...banner, secondaryText: e.target.value })} /></label>
            </div>
            <Button type="submit" disabled={save.isPending}>Save announcement</Button>
          </form>
        </>
      )}

      {tab === "try-on" && (
        <form className="admin-panel admin-form" style={{ maxWidth: "100%" }} onSubmit={e => { e.preventDefault(); save.mutate({ key: "try_on_config", value: tryOn }); }}>
          <div className="adm-panel-head">
            <div>
              <h2>Virtual Try-On configuration</h2>
              <p className="admin-note">Controls storefront visibility and customer-facing copy for the reserved Virtual Try-On experience.</p>
            </div>
            <AdminBadge tone={tryOn.status === "coming_soon" ? "warn" : "neutral"}>
              {tryOn.status === "coming_soon" ? "Coming Soon" : "Disabled"}
            </AdminBadge>
          </div>
          <div className="adm-notice-banner" role="note">
            <Info size={16} aria-hidden="true" />
            <span>Live 3D fitting is not implemented yet. Keep status as “Coming soon” until the try-on engine is connected.</span>
          </div>
          <label className="admin-checkbox"><input type="checkbox" checked={tryOn.visible} onChange={e => setTryOn({ ...tryOn, visible: e.target.checked })} /> Show try-on section on product pages</label>
          <div className="admin-field-grid">
            <label>Status<select value={tryOn.status} onChange={e => setTryOn({ ...tryOn, status: e.target.value as "coming_soon" | "disabled" })}>
              <option value="coming_soon">Coming soon (placeholder)</option>
              <option value="disabled">Disabled</option>
            </select></label>
            <label>Headline<Input value={tryOn.headline} onChange={e => setTryOn({ ...tryOn, headline: e.target.value })} /></label>
          </div>
          <label>Announcement<textarea rows={2} value={tryOn.announcement} onChange={e => setTryOn({ ...tryOn, announcement: e.target.value })} /></label>
          <label>User instructions<textarea rows={2} value={tryOn.instructions} onChange={e => setTryOn({ ...tryOn, instructions: e.target.value })} /></label>
          <Button type="submit" disabled={save.isPending}>Save try-on settings</Button>
        </form>
      )}

      {tab === "checkout" && (
        <form className="admin-panel admin-form" style={{ maxWidth: "100%" }} onSubmit={e => { e.preventDefault(); save.mutate({ key: "checkout_config", value: checkout }); }}>
          <h2>Checkout &amp; payment</h2>
          <p className="admin-note">Online payment requires SSLCommerz credentials configured in Supabase Edge Function secrets (never entered here).</p>
          <label className="admin-checkbox"><input type="checkbox" checked={checkout.codEnabled} onChange={e => setCheckout({ ...checkout, codEnabled: e.target.checked })} /> Allow Cash on Delivery</label>
          <label className="admin-checkbox"><input type="checkbox" checked={checkout.onlinePaymentEnabled} onChange={e => setCheckout({ ...checkout, onlinePaymentEnabled: e.target.checked })} /> Allow Online Payment (when gateway secrets are configured)</label>
          <label>Checkout notice<Input value={checkout.checkoutNotice} onChange={e => setCheckout({ ...checkout, checkoutNotice: e.target.value })} /></label>
          <Button type="submit" disabled={save.isPending}>Save checkout config</Button>
        </form>
      )}

      {tab === "social" && (
        <form className="admin-panel admin-form" style={{ maxWidth: "100%" }} onSubmit={e => { e.preventDefault(); save.mutate({ key: "social_links", value: social }); }}>
          <h2>Social media links</h2>
          <div className="admin-field-grid">
            <label>Instagram<Input type="url" placeholder="https://instagram.com/..." value={social.instagram} onChange={e => setSocial({ ...social, instagram: e.target.value })} /></label>
            <label>Facebook<Input type="url" placeholder="https://facebook.com/..." value={social.facebook} onChange={e => setSocial({ ...social, facebook: e.target.value })} /></label>
            <label>TikTok<Input type="url" placeholder="https://tiktok.com/@..." value={social.tiktok} onChange={e => setSocial({ ...social, tiktok: e.target.value })} /></label>
            <label>YouTube<Input type="url" placeholder="https://youtube.com/..." value={social.youtube} onChange={e => setSocial({ ...social, youtube: e.target.value })} /></label>
          </div>
          <Button type="submit" disabled={save.isPending}>Save social links</Button>
        </form>
      )}

      {tab === "seo" && (
        <form className="admin-panel admin-form" style={{ maxWidth: "100%" }} onSubmit={e => { e.preventDefault(); save.mutate({ key: "seo_defaults", value: seo }); }}>
          <h2>SEO defaults</h2>
          <label>Title template<Input value={seo.titleTemplate} onChange={e => setSeo({ ...seo, titleTemplate: e.target.value })} /></label>
          <label>Default meta description<textarea rows={2} maxLength={320} value={seo.defaultDescription} onChange={e => setSeo({ ...seo, defaultDescription: e.target.value })} /></label>
          <Button type="submit" disabled={save.isPending}>Save SEO</Button>
        </form>
      )}
    </div>
  );
}
