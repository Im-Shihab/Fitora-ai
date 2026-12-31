import { Link } from "react-router-dom";
import { Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cartSubtotal, useShopping, type CartLine } from "@/stores/shopping";
import { formatBdt, imageUrl } from "@/features/catalog/catalog-data";
import { EmptyCatalog } from "@/features/catalog/catalog-components";
import { useCartAvailability } from "./cart-availability";
import "./cart.css";

function CartItem({ item, onNavigate }: { item: CartLine; onNavigate?: () => void }) {
  const { setQuantity, removeCart } = useShopping();
  return <article className="cart-line">
    <Link to={"/fitora/product/" + encodeURIComponent(item.slug)} onClick={onNavigate} className="cart-line-image" aria-label={item.name}>
      {item.imagePath ? <img src={imageUrl(item.imagePath)} alt="" loading="lazy" /> : <ShoppingBag size={22} />}
    </Link>
    <div className="cart-line-info">
      <Link to={"/fitora/product/" + encodeURIComponent(item.slug)} onClick={onNavigate} className="cart-line-name">{item.name}</Link>
      <p>{item.size} · {item.color}</p>
      <strong>{formatBdt(item.unitPrice)}</strong>
      <div className="cart-line-actions">
        <div className="cart-quantity" aria-label={`Quantity for ${item.name}`}>
          <button aria-label={`Decrease ${item.name} quantity`} disabled={item.quantity <= 1 || item.stock < 1} onClick={() => setQuantity(item.variantId, item.quantity - 1)}><Minus size={15} /></button>
          <span aria-live="polite">{item.quantity}</span>
          <button aria-label={`Increase ${item.name} quantity`} disabled={item.quantity >= item.stock} onClick={() => setQuantity(item.variantId, item.quantity + 1)}><Plus size={15} /></button>
        </div>
        <button className="cart-remove" aria-label={`Remove ${item.name}`} onClick={() => removeCart(item.variantId)}><Trash2 size={16} /> Remove</button>
      </div>
      <p className={item.stock < 1 ? "cart-stock-warning" : "cart-stock"}>{item.stock < 1 ? "Unavailable — remove to continue" : `${item.stock} available`}</p>
    </div>
    <strong className="cart-line-total">{formatBdt(Math.round(item.unitPrice * 100) * item.quantity / 100)}</strong>
  </article>;
}

export function CartContent({ drawer = false, onNavigate }: { drawer?: boolean; onNavigate?: () => void }) {
  const cart = useShopping(state => state.cart);
  const availability = useCartAvailability();
  const unavailable = cart.some(item => item.stock < 1);
  if (!cart.length) return <div className={drawer ? "cart-empty-wrap cart-empty-drawer" : "cart-empty-wrap"}>
    <EmptyCatalog
      title="Your bag is empty"
      action={<Button asChild><Link to="/fitora/shop" onClick={onNavigate}>Explore the collection</Link></Button>}
    >Explore the collection to find your next look.</EmptyCatalog>
  </div>;
  return <div className={"cart-content" + (drawer ? " cart-content-drawer" : "")}>
    <div className="cart-content-items">
      {availability.checking && <p className="cart-message" role="status">Checking stock and prices…</p>}
      {availability.failed && <div className="cart-message" role="alert">
        Couldn’t refresh stock. Showing the last known details. <button onClick={() => void availability.retry()}>Retry</button>
      </div>}
      {!availability.connected && <p className="cart-message">Showing stock from your last selection.</p>}
      {availability.notice && <p className="cart-message" role="status">{availability.notice}</p>}
      {cart.map(item => <CartItem key={item.variantId} item={item} onNavigate={onNavigate} />)}
    </div>
    <div className="cart-summary">
      <div className="cart-subtotal"><span>Subtotal</span><strong>{formatBdt(cartSubtotal(cart))}</strong></div>
      <p>Shipping is calculated at checkout. Prices and stock are subject to confirmation.</p>
      {unavailable ? <p className="cart-stock-warning" role="alert">Remove unavailable items to continue.</p> :
        <Button asChild><Link to="/fitora/checkout" onClick={onNavigate}>Checkout</Link></Button>}
      {drawer && <Button asChild variant="outline"><Link to="/fitora/cart" onClick={onNavigate}>View shopping bag</Link></Button>}
    </div>
  </div>;
}

