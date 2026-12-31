import * as Dialog from "@radix-ui/react-dialog";
import { lazy, Suspense } from "react";
import { ShoppingBag, X } from "lucide-react";
import { useCartDrawer, useShopping } from "@/stores/shopping";
import "./cart.css";

const CartContent = lazy(() => import("./cart-content").then(module => ({ default: module.CartContent })));

export function CartDrawer() {
  const { open, setOpen } = useCartDrawer();
  const count = useShopping(state => state.cart.reduce((sum, item) => sum + item.quantity, 0));
  return <Dialog.Root open={open} onOpenChange={setOpen}>
    <Dialog.Trigger asChild>
      <button className="shell-icon cart-trigger" aria-label={`Cart, ${count} items`} title="Cart">
        <ShoppingBag size={21} />{count > 0 && <span className="cart-count">{count > 99 ? "99+" : count}</span>}
      </button>
    </Dialog.Trigger>
    <Dialog.Portal>
      <Dialog.Overlay className="drawer-overlay" />
      <Dialog.Content className="cart-drawer">
        <div className="cart-drawer-heading">
          <Dialog.Title>Shopping cart <span>({count})</span></Dialog.Title>
          <Dialog.Close className="shell-icon" aria-label="Close cart"><X size={21} /></Dialog.Close>
        </div>
        <Dialog.Description className="sr-only">Review and update items in your cart.</Dialog.Description>
        <Suspense fallback={<p className="cart-message" role="status">Loading cart…</p>}>
          <CartContent drawer onNavigate={() => setOpen(false)} />
        </Suspense>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}

