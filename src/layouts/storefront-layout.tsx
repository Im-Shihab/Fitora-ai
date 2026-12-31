import { useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { StorefrontHeader } from "@/components/storefront-header";
import { StorefrontFooter } from "@/components/storefront-footer";
import { useCatalogSource } from "@/features/catalog/catalog-source";

export function StorefrontLayout() {
  const { pathname } = useLocation();
  const demo = useCatalogSource(state => state.demo);
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return <div className="store-shell">
    <a className="skip-link" href="#main-content">Skip to content</a>
    <div className="store-announcement">A little more you, in every look <svg aria-hidden="true" viewBox="0 0 8 8"><circle cx="4" cy="4" r="3" /></svg> Discover the new collection</div>
    <StorefrontHeader />
    {demo && <div className="demo-catalog-notice" role="status">Local demo catalog · The connected database is not ready for this catalog.</div>}
    <main id="main-content" className="store-main"><Outlet /></main>
    <StorefrontFooter />
  </div>;
}

