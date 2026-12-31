import { ArrowRight, ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";
import { BrandMark } from "@/components/brand-mark";

const categories = [
  ["Coats & Jackets", "coats-and-jackets"],
  ["Coordinated Sets", "coordinated-sets"],
  ["Dresses", "dresses"],
  ["Maternity", "maternity"],
  ["Skirts & Pants", "skirts-and-pants"],
  ["Tops", "tops"],
  ["Tunics", "tunics"],
] as const;

export function StorefrontFooter() {
  return <footer className="store-footer">
    <div className="footer-feature">
      <div>
        <span className="footer-eyebrow">A little more you</span>
        <h2>Find your next favorite.</h2>
        <p>Explore thoughtful pieces and new-season looks, picked for your everyday.</p>
      </div>
      <Link to="/fitora/shop" className="footer-feature-link">Explore the collection <ArrowRight size={16} /></Link>
    </div>
    <div className="footer-columns">
      <section className="footer-brand-block" aria-label="About Fitora">
        <Link to="/fitora" className="footer-brand"><BrandMark /><span>fitora</span></Link>
        <p>Style for all the moments that make a day yours.</p>
        <Link className="footer-inline-link" to="/fitora/for-you">Discover your edit <ArrowUpRight size={14} /></Link>
      </section>
      <nav className="footer-link-column" aria-label="Shop categories">
        <h2>Shop</h2>
        <Link to="/fitora/shop">Shop all</Link>
        {categories.map(([label, slug]) => <Link key={slug} to={`/fitora/shop?category=${slug}`}>{label}</Link>)}
      </nav>
      <nav className="footer-link-column" aria-label="Customer care">
        <h2>Customer care</h2>
        <Link to="/fitora/account">My account</Link>
        <Link to="/fitora/account/orders">Order tracking</Link>
        <Link to="/fitora/account/messages">Contact support</Link>
        <Link to="/fitora/cart">Your bag</Link>
        <Link to="/fitora/wishlist">Wishlist</Link>
      </nav>
      <section className="footer-help-block">
        <h2>Here to help</h2>
        <p>Questions about an order or a piece? Send our team a message and we’ll help you out.</p>
        <Link to="/fitora/account/messages" className="footer-help-link">Message Fitora <ArrowRight size={15} /></Link>
        <span className="footer-locale">Bangladesh <span aria-hidden="true">·</span> Prices in BDT</span>
      </section>
    </div>
    <div className="footer-bottom">
      <span>© {new Date().getFullYear()} Fitora. All rights reserved.</span>
      <span className="footer-bottom-note">Made for the way you move through the day.</span>
      <Link to="/fitora" aria-label="Back to Fitora home">Back to top ↑</Link>
    </div>
  </footer>;
}
