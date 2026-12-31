import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { BrandMark } from "@/components/brand-mark";
import { defaultSocialLinks, defaultStoreInfo, fetchPublicNavigation, fetchPublicSettings, type SocialLinksSetting, type StoreInfoSetting } from "@/features/cms/cms-data";

const womenCategories = [
  ["Coats & Jackets", "coats-and-jackets"], ["Coordinated Sets", "coordinated-sets"], ["Dresses", "dresses"],
  ["Maternity", "maternity"], ["Skirts & Pants", "skirts-and-pants"], ["Tops", "tops"], ["Tunics", "tunics"],
] as const;
const menCategories = [
  ["Men’s Shirts", "mens-shirts"], ["Polos & T-Shirts", "mens-polos-t-shirts"],
  ["Jackets & Hoodies", "mens-jackets-hoodies"], ["Men’s Bottoms", "mens-bottoms"],
  ["Panjabi & Waistcoats", "panjabi-waistcoats"],
] as const;
const defaultPolicies = [
  ["About Us", "/fitora/pages/about-us"],
  ["Shipping Policy", "/fitora/pages/shipping-policy"],
  ["Return & Refund Policy", "/fitora/pages/return-refund-policy"],
  ["Privacy Policy", "/fitora/pages/privacy-policy"],
  ["Terms & Conditions", "/fitora/pages/terms-and-conditions"],
] as const;

export function StorefrontFooter() {
  const [email, setEmail] = useState("");
  const [notice, setNotice] = useState("");
  const settings = useQuery({ queryKey: ["cms", "settings"], queryFn: ({ signal }) => fetchPublicSettings(signal), staleTime: 120_000, retry: 0 });
  const nav = useQuery({ queryKey: ["cms", "navigation"], queryFn: ({ signal }) => fetchPublicNavigation(signal), staleTime: 120_000, retry: 0 });
  const info: StoreInfoSetting = { ...defaultStoreInfo, ...((settings.data?.store_info as Partial<StoreInfoSetting> | undefined) ?? {}) };
  const social: SocialLinksSetting = { ...defaultSocialLinks, ...((settings.data?.social_links as Partial<SocialLinksSetting> | undefined) ?? {}) };
  const policyLinks = (nav.data ?? []).filter(i => i.location === "footer_policies").map(i => [i.label, i.href] as const);
  const policies = policyLinks.length ? policyLinks : defaultPolicies;
  const contact = info.contactEmail || "fitora.ai@proton.me";
  const activeSocials = Object.entries(social).filter(([, url]) => url && url.startsWith("https://"));

  function newsletter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const clean = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) { setNotice("Enter a valid email address."); return; }
    const subject = encodeURIComponent(`${info.name} newsletter signup`);
    const body = encodeURIComponent(`Please add this address to the ${info.name} newsletter: ${clean}`);
    window.location.href = `mailto:${contact}?subject=${subject}&body=${body}`;
    setNotice("Your email app will open so you can send the signup request.");
  }

  return <footer className="store-footer">
    <div className="footer-feature">
      <div><span className="footer-eyebrow">A little more you</span><h2>Find your next favorite.</h2><p>Explore thoughtful pieces and new-season looks, picked for your everyday.</p></div>
      <Link to="/fitora/shop" className="footer-feature-link">Explore the collection <ArrowRight size={16} /></Link>
    </div>
    <div className="footer-columns footer-columns-extended">
      <section className="footer-brand-block" aria-label="About Fitora">
        <Link to="/fitora" className="footer-brand"><BrandMark /></Link>
        <p>{info.tagline}</p>
        {activeSocials.length ? (
          <div className="mt-2 flex flex-wrap gap-3 text-xs uppercase tracking-wider">
            {activeSocials.map(([label, url]) => <a key={label} href={url} target="_blank" rel="noopener noreferrer">{label}</a>)}
          </div>
        ) : <p className="footer-socials-note">Follow {info.name} on social — profile links coming soon.</p>}
      </section>
      <nav className="footer-link-column" aria-label="Women’s categories"><h2>Women</h2><Link to="/fitora/shop">Shop all</Link>
        {womenCategories.map(([label, slug]) => <Link key={slug} to={`/fitora/shop?category=${slug}`}>{label}</Link>)}
      </nav>
      <nav className="footer-link-column" aria-label="Men’s categories"><h2>Men</h2><Link to="/fitora/men">Men’s edit</Link>
        {menCategories.map(([label, slug]) => <Link key={slug} to={`/fitora/shop?category=${slug}`}>{label}</Link>)}
        <Link to="/fitora/categories">All categories</Link>
      </nav>
      <nav className="footer-link-column" aria-label="Customer care"><h2>Customer care</h2>
        <Link to="/fitora/account">My account</Link><Link to="/fitora/account/orders">Order tracking</Link><Link to="/fitora/account/messages">Contact support</Link><Link to="/fitora/cart">Shopping Bag</Link><Link to="/fitora/wishlist">Wishlist</Link><Link to="/fitora/try-on">Virtual Try-On</Link>
      </nav>
      <div className="footer-help-block"><h2>Policies & info</h2>
        <div className="footer-policy-links">{policies.map(([label, href]) => <Link key={href} to={href}>{label}</Link>)}</div>
      </div>
    </div>
    <div className="footer-lower">
      <section className="footer-newsletter"><div><h2>A note from {info.name}</h2><p>New arrivals and thoughtful edits, occasionally.</p></div>
        <form onSubmit={newsletter}><label className="sr-only" htmlFor="footer-email">Email address</label><input id="footer-email" type="email" value={email} onChange={event => setEmail(event.target.value)} placeholder="Your email address" required /><button type="submit">Sign up <ArrowRight size={14} /></button></form>
        <span className="newsletter-note" role="status">{notice || "Opens your email app to send the signup request."}</span>
      </section>
      <section className="footer-trust" aria-label="Payment methods accepted"><span>Secure ways to pay</span><div><b>bKash</b><b>Nagad</b><b>Visa</b><b>Mastercard</b><b>Cash on Delivery</b></div></section>
    </div>
    <div className="footer-bottom"><span>© {new Date().getFullYear()} {info.name}. All rights reserved.</span><span className="footer-bottom-note">{info.address} · Prices in {info.currency}</span><Link to="/fitora" aria-label="Back to Fitora home">Back to top ↑</Link></div>
  </footer>;
}
