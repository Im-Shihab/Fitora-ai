import { Link } from "react-router-dom";
import { BrandMark } from "@/components/brand-mark";

export function StorefrontFooter() {
  return <footer className="store-footer">
    <div className="footer-inner">
      <div>
        <Link to="/fitora" className="store-brand"><BrandMark /><span>FITORA</span></Link>
        <p>Fashion commerce for Bangladesh.</p>
      </div>
      <nav aria-label="Footer navigation">
        <Link to="/fitora/shop">Shop</Link>
        <Link to="/fitora/categories">Categories</Link>
        <Link to="/fitora/account">Account</Link>
        <Link to="/fitora/admin/login">Staff login</Link>
      </nav>
    </div>
    <div className="footer-bottom"><span>© {new Date().getFullYear()} Fitora</span><span>Bangladesh · BDT</span></div>
  </footer>;
}

