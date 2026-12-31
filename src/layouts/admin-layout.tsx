import { useEffect } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import * as Dialog from "@radix-ui/react-dialog";
import { Boxes, ClipboardList, LayoutDashboard, Menu, MessageCircle, Tags, Users, ArrowUpRight } from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { NavigationDrawer } from "@/components/navigation-drawer";
import { unreadCount, useMessagePreview } from "@/stores/message-preview";
import { useCatalogSource } from "@/features/catalog/catalog-source";
import { SignOutButton } from "@/features/auth/auth-pages";
import { useAuth } from "@/features/auth/auth-context";

const adminLinks = [
  { to: "/fitora/admin", label: "Dashboard", icon: LayoutDashboard },
  { to: "/fitora/admin/products", label: "Products", icon: Boxes },
  { to: "/fitora/admin/categories", label: "Categories", icon: Tags },
  { to: "/fitora/admin/orders", label: "Orders", icon: ClipboardList },
  { to: "/fitora/admin/messages", label: "Inbox", icon: MessageCircle },
  { to: "/fitora/admin/staff", label: "Staff", icon: Users },
];

function AdminNav({ drawer = false }: { drawer?: boolean }) {
  const unread = useMessagePreview(state => unreadCount(state.messages, "staff"));
  return <nav aria-label="Admin navigation" className={drawer ? "drawer-nav" : "admin-nav"}>
    {adminLinks.map(({ to, label, icon: Icon }) => {
      const link = <NavLink to={to} end={to === "/fitora/admin"}><Icon size={19} /><span>{label}</span>
        {label === "Inbox" && unread > 0 && <span className="ml-auto rounded-full bg-brand px-2 text-xs text-brand-foreground" aria-label={unread + " unread"}>{unread}</span>}
      </NavLink>;
      return drawer ? <Dialog.Close asChild key={to}>{link}</Dialog.Close> : <div key={to}>{link}</div>;
    })}
  </nav>;
}

export function AdminLayout() {
  const { pathname } = useLocation();
  const demo = useCatalogSource(state => state.demo);
  const { user } = useAuth();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return <div className="admin-shell">
    <a className="skip-link" href="#admin-content">Skip to content</a>
    <aside className="admin-sidebar">
      <Link to="/fitora/admin" className="store-brand"><BrandMark /></Link>
      <div className="admin-caption">Management</div>
      <AdminNav />
      <Link to="/fitora" className="admin-store-link">View storefront <ArrowUpRight size={16} /></Link>
    </aside>
    <div className="admin-workspace">
      <header className="admin-header">
        <NavigationDrawer title="Admin navigation" trigger={<button className="shell-icon admin-menu-trigger" aria-label="Open admin menu"><Menu size={22} /></button>}>
          <AdminNav drawer />
        </NavigationDrawer>
        <strong>Fitora management</strong>
        <span className="admin-session-email">{user?.email}</span>
        <SignOutButton />
        <Link to="/fitora">Storefront <ArrowUpRight size={15} /></Link>
      </header>
      {demo && <div className="demo-catalog-notice" role="status">Local demo workspace · Changes are stored on this device.</div>}
      <main id="admin-content" className="admin-content"><Outlet /></main>
    </div>
  </div>;
}

