import { useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { StorefrontHeader } from "@/components/storefront-header";
import { StorefrontFooter } from "@/components/storefront-footer";

export function StorefrontLayout() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return <div className="store-shell">
    <a className="skip-link" href="#main-content">Skip to content</a>
    <StorefrontHeader />
    <main id="main-content" className="store-main"><Outlet /></main>
    <StorefrontFooter />
  </div>;
}

