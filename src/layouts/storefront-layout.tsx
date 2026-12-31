import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Outlet, useLocation } from "react-router-dom";
import { StorefrontHeader } from "@/components/storefront-header";
import { StorefrontFooter } from "@/components/storefront-footer";
import { useCatalogSource } from "@/features/catalog/catalog-source";
import { defaultAnnouncement, fetchPublicNavigation, fetchPublicSettings, type AnnouncementSetting } from "@/features/cms/cms-data";

export function StorefrontLayout() {
  const { pathname } = useLocation();
  const demo = useCatalogSource(state => state.demo);
  const settings = useQuery({
    queryKey: ["cms", "settings"],
    queryFn: ({ signal }) => fetchPublicSettings(signal),
    staleTime: 120_000,
    retry: 0,
  });
  const nav = useQuery({
    queryKey: ["cms", "navigation"],
    queryFn: ({ signal }) => fetchPublicNavigation(signal),
    staleTime: 120_000,
    retry: 0,
  });
  const cmsHeaderLinks = (nav.data ?? [])
    .filter(item => item.location === "header")
    .map(item => ({ to: item.href, label: item.label }));
  const banner: AnnouncementSetting = {
    ...defaultAnnouncement,
    ...((settings.data?.announcement_bar as Partial<AnnouncementSetting> | undefined) ?? {}),
  };
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return <div className="store-shell">
    <a className="skip-link" href="#main-content">Skip to content</a>
    {banner.enabled && (
      <div className="store-announcement">
        {banner.text} <svg aria-hidden="true" viewBox="0 0 8 8"><circle cx="4" cy="4" r="3" /></svg> {banner.secondaryText}
      </div>
    )}
    <StorefrontHeader cmsLinks={cmsHeaderLinks} />
    {demo && <div className="demo-catalog-notice" role="status">Local demo catalog · The connected database is not ready for this catalog.</div>}
    <main id="main-content" className="store-main"><Outlet /></main>
    <StorefrontFooter />
  </div>;
}
