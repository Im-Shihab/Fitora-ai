import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { CartContent } from "./cart-content";
import "./shopping-pages.css";

export function CartPage() {
  return <div className="shopping-page">
    <div className="page-kicker">Fitora / Shopping</div><h1>Shopping cart</h1>
    <CartContent />
    <div className="shopping-footer"><Button asChild variant="outline"><Link to="/fitora/shop">Continue shopping</Link></Button></div>
  </div>;
}

