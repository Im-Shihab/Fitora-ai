import { type FormEvent } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import * as Dialog from "@radix-ui/react-dialog";
import { Heart, Menu, Search, UserRound } from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { NavigationDrawer } from "@/components/navigation-drawer";
import { CartDrawer } from "@/features/cart/cart-drawer";

const defaultLinks = [
  { to: "/fitora", label: "Women" },
  { to: "/fitora/men", label: "Men" },
  { to: "/fitora/shop", label: "Shop" },
  { to: "/fitora/categories", label: "Categories" },
  { to: "/fitora/for-you", label: "For you" },
];

function SearchForm() {
  const { search } = useLocation();
  const navigate = useNavigate();
  const query = new URLSearchParams(search).get("q") ?? "";
  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = String(new FormData(event.currentTarget).get("q") ?? "").trim();
    const params = new URLSearchParams();
    if (value) params.set("q", value);
    navigate("/fitora/shop" + (params.size ? "?" + params.toString() : ""));
  }
  return <form action="/fitora/shop" method="get" role="search" className="shell-search" key={search} onSubmit={submitSearch}>
    <Search size={19} aria-hidden="true" />
    <input type="search" name="q" defaultValue={query} aria-label="Search products" placeholder="Search styles, products..." />
    <button type="submit" aria-label="Submit search"><span>Search</span><Search size={17} /></button>
  </form>;
}

export function StorefrontHeader({ cmsLinks }: { cmsLinks?: { to: string; label: string }[] } = {}) {
  const links = cmsLinks?.length ? cmsLinks : defaultLinks;

  return <header className="store-header">
    <div className="store-header-inner">
      <NavigationDrawer title="Fitora menu" trigger={<button className="shell-icon mobile-menu-trigger" aria-label="Open navigation menu"><Menu size={23} /></button>}>
        <nav className="drawer-nav" aria-label="Mobile navigation">
          {[...links, { to: "/fitora/wishlist", label: "Wishlist" }, { to: "/fitora/cart", label: "Cart" }, { to: "/fitora/account", label: "Account" }].map(link =>
            <Dialog.Close asChild key={link.to}><NavLink to={link.to} end={link.to === "/fitora"}>{link.label}</NavLink></Dialog.Close>,
          )}
        </nav>
      </NavigationDrawer>
      <Link to="/fitora" className="store-brand" aria-label="Fitora home"><BrandMark /></Link>
      <nav className="store-nav" aria-label="Store navigation">
        {links.map(link => <NavLink key={link.to} to={link.to} end={link.to === "/fitora"}>{link.label}</NavLink>)}
      </nav>
      <div className="desktop-search"><SearchForm /></div>
      <div className="store-actions">
        <NavLink to="/fitora/wishlist" className="shell-icon" aria-label="Wishlist" title="Wishlist"><Heart size={21} /></NavLink>
        <CartDrawer />
        <NavLink to="/fitora/account" className="shell-icon" aria-label="Account" title="Account"><UserRound size={21} /></NavLink>
      </div>
    </div>
    <div className="mobile-search"><SearchForm /></div>
  </header>;
}
