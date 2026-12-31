import { useEffect } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import * as Dialog from "@radix-ui/react-dialog";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowUpRight, BarChart3, Boxes, ClipboardList, FileText, Layers,
  LayoutDashboard, Menu, MessageCircle, Settings, Star, Tags, TicketPercent,
  Users, Warehouse, ShieldCheck,
} from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { NavigationDrawer } from "@/components/navigation-drawer";
import { unreadCount, useMessagePreview } from "@/stores/message-preview";
import { useCatalogSource } from "@/features/catalog/catalog-source";
import { SignOutButton } from "@/features/auth/auth-pages";
import { useAuth } from "@/features/auth/auth-context";
import { useStaffRole, type StaffRole } from "@/features/auth/use-staff-role";
import { supabase } from "@/lib/supabase";

const adminLinks: { to: string; label: string; icon: typeof LayoutDashboard; roles: StaffRole[] }[] = [
  { to: "/fitora/admin", label: "Dashboard", icon: LayoutDashboard, roles: ["super_admin", "admin", "order_manager"] },
  { to: "/fitora/admin/products", label: "Products", icon: Boxes, roles: ["super_admin", "admin", "product_manager", "inventory_manager"] },
  { to: "/fitora/admin/categories", label: "Categories", icon: Tags, roles: ["super_admin", "admin", "product_manager"] },
  { to: "/fitora/admin/collections", label: "Collections", icon: Layers, roles: ["super_admin", "admin", "product_manager"] },
  { to: "/fitora/admin/inventory", label: "Inventory", icon: Warehouse, roles: ["super_admin", "admin", "product_manager", "inventory_manager"] },
  { to: "/fitora/admin/orders", label: "Orders", icon: ClipboardList, roles: ["super_admin", "admin", "order_manager"] },
  { to: "/fitora/admin/customers", label: "Customers", icon: Users, roles: ["super_admin", "admin", "order_manager"] },
  { to: "/fitora/admin/coupons", label: "Coupons", icon: TicketPercent, roles: ["super_admin", "admin"] },
  { to: "/fitora/admin/reviews", label: "Reviews", icon: Star, roles: ["super_admin", "admin", "order_manager", "customer_support"] },
  { to: "/fitora/admin/messages", label: "Inbox", icon: MessageCircle, roles: ["super_admin", "admin", "order_manager", "customer_support"] },
  { to: "/fitora/admin/cms", label: "Website CMS", icon: FileText, roles: ["super_admin", "admin"] },
  { to: "/fitora/admin/reports", label: "Reports", icon: BarChart3, roles: ["super_admin", "admin", "order_manager"] },
  { to: "/fitora/admin/settings", label: "Settings", icon: Settings, roles: ["super_admin", "admin"] },
  { to: "/fitora/admin/staff", label: "Staff", icon: ShieldCheck, roles: ["super_admin"] },
];

function AdminNav({ drawer = false, role, unread }: { drawer?: boolean; role: StaffRole | null; unread: number }) {
  const links = role ? adminLinks.filter(item => item.roles.includes(role)) : [];
  return <nav aria-label="Admin navigation" className={drawer ? "drawer-nav" : "admin-nav"}>
    {links.map(({ to, label, icon: Icon }) => {
      const link = <NavLink to={to} end={to === "/fitora/admin"}><Icon size={18} /><span>{label}</span>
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
  const { role } = useStaffRole();
  const previewUnread = useMessagePreview(state => unreadCount(state.messages, "staff"));
  const canReadMessages = role === "super_admin" || role === "admin" || role === "order_manager" || role === "customer_support";
  const liveUnread = useQuery({
    queryKey: ["messages", "staff-unread"],
    queryFn: async ({ signal }) => {
      if (!supabase) return 0;
      const { count, error } = await supabase
        .from("messages")
        .select("id", { count: "exact", head: true })
        .eq("sender_kind", "customer")
        .is("staff_read_at", null)
        .abortSignal(signal);
      if (error) return 0;
      return count ?? 0;
    },
    enabled: !demo && !!supabase && canReadMessages,
    staleTime: 30_000,
  });
  const unread = demo ? previewUnread : (liveUnread.data ?? 0);
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return <div className="admin-shell">
    <a className="skip-link" href="#admin-content">Skip to content</a>
    <aside className="admin-sidebar">
      <Link to="/fitora/admin" className="store-brand"><BrandMark /></Link>
      <div className="admin-caption">Management CMS</div>
      <AdminNav role={role} unread={unread} />
      <Link to="/fitora" className="admin-store-link">View storefront <ArrowUpRight size={16} /></Link>
    </aside>
    <div className="admin-workspace">
      <header className="admin-header">
        <NavigationDrawer title="Admin navigation" trigger={<button className="shell-icon admin-menu-trigger" aria-label="Open admin menu"><Menu size={22} /></button>}>
          <AdminNav drawer role={role} unread={unread} />
        </NavigationDrawer>
        <strong>Fitora CMS</strong>
        <span className="admin-session-email">{user?.email}</span>
        <SignOutButton />
        <Link to="/fitora">Storefront <ArrowUpRight size={15} /></Link>
      </header>
      {demo && <div className="demo-catalog-notice" role="status">Local demo workspace · Changes are stored on this device.</div>}
      <main id="admin-content" className="admin-content"><Outlet /></main>
    </div>
  </div>;
}
