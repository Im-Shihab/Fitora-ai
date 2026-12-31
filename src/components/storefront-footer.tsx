import { useState, type FormEvent } from "react";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";
import { BrandMark } from "@/components/brand-mark";

const categories = [
  ["Coats & Jackets", "coats-and-jackets"], ["Coordinated Sets", "coordinated-sets"], ["Dresses", "dresses"],
  ["Maternity", "maternity"], ["Skirts & Pants", "skirts-and-pants"], ["Tops", "tops"], ["Tunics", "tunics"],
] as const;
const contact = "fitora.ai@proton.me";
const policies = ["Return & Exchange Policy", "Shipping Info", "Privacy Policy", "Terms & Conditions"];

export function StorefrontFooter() {
  const [email, setEmail] = useState("");
  const [notice, setNotice] = useState("");
  function newsletter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const clean = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) { setNotice("Enter a valid email address."); return; }
    const subject = encodeURIComponent("Fitora newsletter signup");
    const body = encodeURIComponent(`Please add this address to the Fitora newsletter: ${clean}`);
    window.location.href = `mailto:${contact}?subject=${subject}&body=${body}`;
    setNotice("Your email app will open so you can send the signup request.");
  }
  return <footer className="store-footer">
    <div className="footer-feature">
      <div><span className="footer-eyebrow">A little more you</span><h2>Find your next favorite.</h2><p>Explore thoughtful pieces and new-season looks, picked for your everyday.</p></div>
      <Link to="/fitora/shop" className="footer-feature-link">Explore the collection <ArrowRight size={16} /></Link>
    </div>
    <div className="footer-columns">
      <section className="footer-brand-block" aria-label="About Fitora">
        <Link to="/fitora" className="footer-brand"><BrandMark /></Link>
        <p>Style for all the moments that make a day yours.</p>
        <div className="footer-socials" aria-label="Social media">
          <a href="https://www.facebook.com/" target="_blank" rel="noreferrer" aria-label="Open Facebook"><span aria-hidden="true">f</span></a>
          <a href="https://www.instagram.com/" target="_blank" rel="noreferrer" aria-label="Open Instagram"><span aria-hidden="true">◎</span></a>
        </div>
      </section>
      <nav className="footer-link-column" aria-label="Shop categories"><h2>Shop</h2><Link to="/fitora/shop">Shop all</Link>
        {categories.map(([label, slug]) => <Link key={slug} to={`/fitora/shop?category=${slug}`}>{label}</Link>)}
      </nav>
      <nav className="footer-link-column" aria-label="Customer care"><h2>Customer care</h2>
        <Link to="/fitora/account">My account</Link><Link to="/fitora/account/orders">Order tracking</Link><Link to="/fitora/account/messages">Contact support</Link><Link to="/fitora/cart">Your Bag</Link><Link to="/fitora/wishlist">Wishlist</Link>
      </nav>
      <div className="footer-help-block"><h2>Policies & support</h2>
        <div className="footer-policy-links">{policies.map(label => <a key={label} href={`mailto:${contact}?subject=${encodeURIComponent(label)}`}>{label}<ArrowUpRight size={12} /></a>)}</div>
        <p>Need help with a policy or an order? Email our team and we’ll help you out.</p>
      </div>
    </div>
    <div className="footer-lower">
      <section className="footer-newsletter"><div><h2>A note from Fitora</h2><p>New arrivals and thoughtful edits, occasionally.</p></div>
        <form onSubmit={newsletter}><label className="sr-only" htmlFor="footer-email">Email address</label><input id="footer-email" type="email" value={email} onChange={event => setEmail(event.target.value)} placeholder="Your email address" required /><button type="submit">Sign up <ArrowRight size={14} /></button></form>
        <span className="newsletter-note" role="status">{notice || "Opens your email app to send the signup request."}</span>
      </section>
      <section className="footer-trust" aria-label="Payment methods accepted"><span>Secure ways to pay</span><div><b>bKash</b><b>Nagad</b><b>Visa</b><b>Mastercard</b><b>Cash on Delivery</b></div></section>
    </div>
    <div className="footer-bottom"><span>© {new Date().getFullYear()} Fitora. All rights reserved.</span><span className="footer-bottom-note">Bangladesh · Prices in BDT</span><Link to="/fitora" aria-label="Back to Fitora home">Back to top ↑</Link></div>
  </footer>;
}
