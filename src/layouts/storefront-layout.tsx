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
    <div className="store-announcement">A little more you, in every look <span aria-hidden="true">✦</span> Discover the new collection</div>
    <StorefrontHeader />
    {demo && <div className="demo-catalog-notice" role="status">Local demo catalog · The connected database is not ready for this catalog.</div>}
    <main id="main-content" className="store-main"><Outlet /></main>
    <StorefrontFooter />
  </div>;
}

