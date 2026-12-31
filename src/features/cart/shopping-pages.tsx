import { CartContent } from "./cart-content";
import "./shopping-pages.css";

export function CartPage() {
  return <div className="shopping-page">
    <div className="page-kicker">Fitora / Shopping</div><h1>Shopping Bag</h1>
    <CartContent />
  </div>;
}

