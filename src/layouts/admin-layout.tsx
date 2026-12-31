import { useEffect, useMemo, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import * as Dialog from "@radix-ui/react-dialog";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { signOut } from "firebase/auth";
import {
  ArrowUpRight, BarChart3, Bell, Boxes, ChevronDown, ChevronRight, ClipboardList,
  FileText, Layers, LayoutDashboard, LogOut, Menu, MessageCircle, PanelLeft,
  Search, Settings, ShieldCheck, Star, Tags, TicketPercent, Users, Warehouse,
} from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { NavigationDrawer } from "@/components/navigation-drawer";
import { unreadCount, useMessagePreview } from "@/stores/message-preview";
import { useCatalogSource } from "@/features/catalog/catalog-source";
import { useAuth } from "@/features/auth/auth-context";
import { useStaffRole, type StaffRole } from "@/features/auth/use-staff-role";
import { firebaseAuth } from "@/lib/firebase";
import { supabase } from "@/lib/supabase";
import { adminRecentMessages, lowStock } from "@/features/admin/admin-data";
import { AdminBadge } from "@/features/admin/admin-ui";
import "@/features/admin/admin.css";

type AdminNavItem = {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  roles: StaffRole[];
};

type AdminNavGroup = {
  label: string;
  items: AdminNavItem[];
};

const navGroups: AdminNavGroup[] = [
  {
    label: "Overview",
    items: [
      { to: "/fitora/admin", label: "Dashboard", icon: LayoutDashboard, roles: ["super_admin", "admin", "order_manager"] },
      { to: "/fitora/admin/reports", label: "Reports", icon: BarChart3, roles: ["super_admin", "admin", "order_manager"] },
      { to: "/fitora/admin/messages", label: "Inbox", icon: MessageCircle, roles: ["super_admin", "admin", "order_manager", "customer_support"] },
    ],
  },
  {
    label: "Sales",
    items: [
      { to: "/fitora/admin/orders", label: "Orders", icon: ClipboardList, roles: ["super_admin", "admin", "order_manager"] },
      { to: "/fitora/admin/customers", label: "Customers", icon: Users, roles: ["super_admin", "admin", "order_manager"] },
      { to: "/fitora/admin/coupons", label: "Coupons", icon: TicketPercent, roles: ["super_admin", "admin"] },
    ],
  },
  {
    label: "Catalog",
    items: [
      { to: "/fitora/admin/products", label: "Products", icon: Boxes, roles: ["super_admin", "admin", "product_manager", "inventory_manager"] },
      { to: "/fitora/admin/categories", label: "Categories", icon: Tags, roles: ["super_admin", "admin", "product_manager"] },
      { to: "/fitora/admin/collections", label: "Collections", icon: Layers, roles: ["super_admin", "admin", "product_manager"] },
      { to: "/fitora/admin/inventory", label: "Inventory", icon: Warehouse, roles: ["super_admin", "admin", "product_manager", "inventory_manager"] },
    ],
  },
  {
    label: "Content",
    items: [
      { to: "/fitora/admin/cms", label: "Website CMS", icon: FileText, roles: ["super_admin", "admin"] },
      { to: "/fitora/admin/reviews", label: "Reviews", icon: Star, roles: ["super_admin", "admin", "order_manager", "customer_support"] },
    ],
  },
  {
    label: "System",
    items: [
      { to: "/fitora/admin/staff", label: "Team & Staff", icon: ShieldCheck, roles: ["super_admin"] },
      { to: "/fitora/admin/settings", label: "Settings", icon: Settings, roles: ["super_admin", "admin"] },
    ],
  },
];

const allNavItems = navGroups.flatMap(group => group.items.map(item => ({ ...item, group: group.label })));

const roleLabels: Record<StaffRole, string> = {
  super_admin: "Super Admin",
  admin: "Admin",
  product_manager: "Product Manager",
  inventory_manager: "Inventory Manager",
  order_manager: "Order Manager",
  customer_support: "Customer Support",
};

function currentPageMeta(pathname: string) {
  if (pathname === "/fitora/admin") return { group: "Overview", title: "Dashboard" };
  if (pathname.startsWith("/fitora/admin/products/new")) return { group: "Catalog", title: "New product" };
  if (/^\/fitora\/admin\/products\/[^/]+\/edit/.test(pathname)) return { group: "Catalog", title: "Edit product" };
  if (/^\/fitora\/admin\/orders\/[^/]+/.test(pathname)) return { group: "Sales", title: "Order details" };
  const match = allNavItems.find(item => item.to !== "/fitora/admin" && pathname.startsWith(item.to));
  if (match) return { group: match.group, title: match.label };
  return { group: "Management", title: "Fitora CMS" };
}

function SidebarNav({
  drawer = false,
  role,
  unread,
  collapsed = false,
}: {
  drawer?: boolean;
  role: StaffRole | null;
  unread: number;
  collapsed?: boolean;
}) {
  return (
    <nav aria-label="Admin navigation" className={drawer ? "adm-drawer-nav" : "adm-nav"}>
      {navGroups.map(group => {
        const items = role ? group.items.filter(item => item.roles.includes(role)) : [];
        if (!items.length) return null;
        return (
          <div className="adm-nav-group" key={group.label}>
            <div className="adm-nav-label">{group.label}</div>
            <div className="adm-nav-list">
              {items.map(({ to, label, icon: Icon }) => {
                const link = (
                  <NavLink
                    to={to}
                    end={to === "/fitora/admin"}
                    className="adm-nav-link"
                    title={collapsed ? label : undefined}
                  >
                    <Icon size={18} strokeWidth={1.85} />
                    <span className="adm-nav-text">{label}</span>
                    {label === "Inbox" && unread > 0 && (
                      <span className="adm-nav-pill" aria-label={`${unread} unread`}>
                        {unread > 99 ? "99+" : unread}
                      </span>
                    )}
                  </NavLink>
                );
                return drawer ? <Dialog.Close asChild key={to}>{link}</Dialog.Close> : <div key={to}>{link}</div>;
              })}
            </div>
          </div>
        );
      })}
    </nav>
  );
}

export function AdminLayout() {
  const { pathname } = useLocation();
  const demo = useCatalogSource(state => state.demo);
  const { user } = useAuth();
  const { role } = useStaffRole();
  const queryClient = useQueryClient();

  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem("fitora-admin-sidebar-collapsed") === "1";
    } catch {
      return false;
    }
  });
  const [searchQuery, setSearchQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [signOutError, setSignOutError] = useState("");

  const searchRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const previewUnread = useMessagePreview(state => unreadCount(state.messages, "staff"));
  const canReadMessages = role === "super_admin" || role === "admin" || role === "order_manager" || role === "customer_support";
  const canReadStock = role === "super_admin" || role === "admin" || role === "product_manager" || role === "inventory_manager";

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

  const recentMsgs = useQuery({
    queryKey: ["admin", "recent-messages"],
    queryFn: ({ signal }) => adminRecentMessages(signal),
    enabled: !demo && !!supabase && canReadMessages && notifOpen,
    staleTime: 30_000,
    retry: 0,
  });

  const stockAlerts = useQuery({
    queryKey: ["admin", "low-stock"],
    queryFn: ({ signal }) => lowStock(signal),
    enabled: !!role && canReadStock,
    staleTime: 60_000,
    retry: 0,
  });

  const unread = demo ? previewUnread : (liveUnread.data ?? 0);
  const lowStockCount = stockAlerts.data?.length ?? 0;
  const bellCount = unread + (lowStockCount > 0 ? 1 : 0);

  const permittedItems = useMemo(
    () => (role ? allNavItems.filter(item => item.roles.includes(role)) : []),
    [role],
  );

  const searchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return permittedItems.slice(0, 6);
    return permittedItems.filter(item =>
      `${item.label} ${item.group}`.toLowerCase().includes(q),
    );
  }, [permittedItems, searchQuery]);

  const mobileTabs = useMemo(() => {
    const preferred = [
      "/fitora/admin",
      "/fitora/admin/orders",
      "/fitora/admin/products",
      "/fitora/admin/inventory",
    ];
    return preferred
      .map(path => permittedItems.find(item => item.to === path))
      .filter((item): item is (typeof permittedItems)[number] => Boolean(item))
      .slice(0, 4);
  }, [permittedItems]);

  const pageMeta = currentPageMeta(pathname);
  const displayName = user?.displayName?.trim() || user?.email?.split("@")[0] || "Staff";
  const initials = displayName
    .split(/[\s._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(part => part[0]?.toUpperCase() ?? "")
    .join("") || "F";

  useEffect(() => {
    window.scrollTo(0, 0);
    setSearchOpen(false);
    setNotifOpen(false);
    setProfileOpen(false);
  }, [pathname]);

  useEffect(() => {
    try {
      window.localStorage.setItem("fitora-admin-sidebar-collapsed", collapsed ? "1" : "0");
    } catch {
      // Ignore storage errors (private mode).
    }
  }, [collapsed]);

  useEffect(() => {
    function handleOutside(event: MouseEvent) {
      const target = event.target as Node;
      if (searchRef.current && !searchRef.current.contains(target)) setSearchOpen(false);
      if (notifRef.current && !notifRef.current.contains(target)) setNotifOpen(false);
      if (profileRef.current && !profileRef.current.contains(target)) setProfileOpen(false);
    }
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setSearchOpen(false);
        setNotifOpen(false);
        setProfileOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, []);

  async function handleSignOut() {
    if (!firebaseAuth) return;
    setSignOutError("");
    try {
      await signOut(firebaseAuth);
      for (const key of ["auth", "orders", "messages", "admin", "discovery"]) {
        queryClient.removeQueries({ queryKey: [key] });
      }
    } catch {
      setSignOutError("Could not sign out. Please try again.");
    }
  }

  return (
    <div className={`admin-shell${collapsed ? " is-collapsed" : ""}`}>
      <a className="skip-link" href="#admin-content">Skip to content</a>

      <aside className="adm-sidebar" aria-label="Admin sidebar">
        <Link to="/fitora/admin" className="adm-sidebar-brand" title="Fitora Management">
          {collapsed ? <span className="adm-brand-badge" aria-label="Fitora">F</span> : <BrandMark />}
        </Link>
        <div className="adm-sidebar-scroll">
          <SidebarNav role={role} unread={unread} collapsed={collapsed} />
        </div>
        <div className="adm-sidebar-footer">
          <Link to="/fitora" className="adm-store-link" title={collapsed ? "View storefront" : undefined}>
            <ArrowUpRight size={17} />
            <span>View storefront</span>
          </Link>
        </div>
      </aside>

      <div className="adm-workspace">
        <header className="adm-header">
          <div className="adm-header-left">
            <button
              type="button"
              className="adm-icon-btn adm-collapse-btn"
              onClick={() => setCollapsed(prev => !prev)}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              aria-pressed={collapsed}
            >
              <PanelLeft size={18} strokeWidth={1.85} />
            </button>

            <NavigationDrawer
              title="Fitora Management"
              trigger={
                <button type="button" className="adm-icon-btn adm-mobile-menu-btn" aria-label="Open admin menu">
                  <Menu size={18} strokeWidth={1.85} />
                </button>
              }
            >
              <SidebarNav drawer role={role} unread={unread} />
            </NavigationDrawer>

            <div className="adm-header-titles">
              <div className="adm-breadcrumb" aria-label="Breadcrumb">
                <span>Management</span>
                <ChevronRight size={12} aria-hidden="true" />
                <span>{pageMeta.group}</span>
              </div>
              <span className="adm-header-title">{pageMeta.title}</span>
            </div>
          </div>

          <div className="adm-header-right">
            <div className="adm-search-wrap" ref={searchRef}>
              <div className="adm-search-box">
                <Search size={15} aria-hidden="true" />
                <input
                  type="search"
                  value={searchQuery}
                  onFocus={() => setSearchOpen(true)}
                  onChange={e => {
                    setSearchQuery(e.target.value);
                    setSearchOpen(true);
                  }}
                  placeholder="Jump to page…"
                  aria-label="Search admin pages"
                />
              </div>
              {searchOpen && (
                <div className="adm-search-results" role="listbox" aria-label="Admin page matches">
                  {!searchMatches.length ? (
                    <div className="adm-search-empty">No matching admin pages.</div>
                  ) : (
                    searchMatches.map(({ to, label, group, icon: Icon }) => (
                      <Link
                        key={to}
                        to={to}
                        className="adm-search-item"
                        onClick={() => {
                          setSearchQuery("");
                          setSearchOpen(false);
                        }}
                      >
                        <Icon size={15} />
                        <span>{label}</span>
                        <small>{group}</small>
                      </Link>
                    ))
                  )}
                </div>
              )}
            </div>

            <div className="adm-pop-anchor" ref={notifRef}>
              <button
                type="button"
                className="adm-icon-btn"
                onClick={() => {
                  setNotifOpen(prev => !prev);
                  setProfileOpen(false);
                }}
                aria-label={`Notifications${bellCount > 0 ? `, ${bellCount} items` : ""}`}
                aria-expanded={notifOpen}
              >
                <Bell size={17} strokeWidth={1.85} />
                {bellCount > 0 && <span className="adm-bell-badge">{bellCount > 99 ? "99+" : bellCount}</span>}
              </button>
              {notifOpen && (
                <div className="adm-popover" role="region" aria-label="Notifications">
                  <div className="adm-popover-head">
                    <strong>Notifications</strong>
                    <AdminBadge tone={bellCount > 0 ? "brand" : "neutral"}>
                      {unread > 0 ? `${unread} unread` : "Up to date"}
                    </AdminBadge>
                  </div>
                  <div className="adm-popover-body">
                    {canReadStock && lowStockCount > 0 && (
                      <Link to="/fitora/admin/inventory" className="adm-notif-item is-unread" onClick={() => setNotifOpen(false)}>
                        <strong>
                          <span>Inventory alert</span>
                          <AdminBadge tone="warn">{lowStockCount}</AdminBadge>
                        </strong>
                        <p>{lowStockCount} active product {lowStockCount === 1 ? "variant needs" : "variants need"} stock confirmation or restocking.</p>
                      </Link>
                    )}
                    {canReadMessages && recentMsgs.data?.map(msg => (
                      <Link
                        key={msg.id}
                        to="/fitora/admin/messages"
                        className={`adm-notif-item${msg.staff_read_at ? "" : " is-unread"}`}
                        onClick={() => setNotifOpen(false)}
                      >
                        <strong>
                          <span>{msg.staff_read_at ? "Customer message" : "Unread message"}</span>
                          <span className="adm-activity-time">{new Date(msg.created_at).toLocaleDateString("en-BD")}</span>
                        </strong>
                        <p>{msg.body}</p>
                      </Link>
                    ))}
                    {(!canReadStock || lowStockCount === 0) && (!canReadMessages || !(recentMsgs.data?.length)) && (
                      <div className="adm-search-empty">No new notifications right now.</div>
                    )}
                  </div>
                  <div className="adm-popover-foot">
                    {canReadMessages ? <Link to="/fitora/admin/messages" onClick={() => setNotifOpen(false)}>Open inbox</Link> : <span />}
                    {canReadStock && <Link to="/fitora/admin/inventory" onClick={() => setNotifOpen(false)}>View inventory</Link>}
                  </div>
                </div>
              )}
            </div>

            <div className="adm-pop-anchor" ref={profileRef}>
              <button
                type="button"
                className="adm-profile-trigger"
                onClick={() => {
                  setProfileOpen(prev => !prev);
                  setNotifOpen(false);
                }}
                aria-expanded={profileOpen}
                aria-haspopup="menu"
                aria-label="Account menu"
              >
                <span className="adm-avatar" aria-hidden="true">{initials}</span>
                <span className="adm-profile-name">{displayName}</span>
                <ChevronDown size={14} aria-hidden="true" />
              </button>
              {profileOpen && (
                <div className="adm-popover" role="menu" aria-label="Account menu">
                  <div className="adm-profile-head">
                    <strong>{displayName}</strong>
                    <span className="adm-profile-email">{user?.email ?? "Signed in"}</span>
                    {role && <div><AdminBadge tone="brand">{roleLabels[role]}</AdminBadge></div>}
                  </div>
                  <div className="adm-profile-menu">
                    <Link to="/fitora" className="adm-menu-item" role="menuitem" onClick={() => setProfileOpen(false)}>
                      <ArrowUpRight size={15} />
                      <span>View storefront</span>
                    </Link>
                    {(role === "super_admin" || role === "admin") && (
                      <Link to="/fitora/admin/settings" className="adm-menu-item" role="menuitem" onClick={() => setProfileOpen(false)}>
                        <Settings size={15} />
                        <span>Store settings</span>
                      </Link>
                    )}
                    <button type="button" className="adm-menu-item is-danger" role="menuitem" onClick={handleSignOut}>
                      <LogOut size={15} />
                      <span>Sign out</span>
                    </button>
                    {signOutError && <div className="admin-error px-2 pb-1" role="alert">{signOutError}</div>}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {demo && <div className="demo-catalog-notice" role="status">Local demo workspace · Changes are stored on this device.</div>}

        <main id="admin-content" className="adm-content">
          <Outlet />
        </main>
      </div>

      <nav className="adm-bottom-nav" aria-label="Quick admin navigation">
        {mobileTabs.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} end={to === "/fitora/admin"} className="adm-bottom-link">
            <Icon size={18} strokeWidth={1.85} />
            <span>{label === "Dashboard" ? "Home" : label}</span>
          </NavLink>
        ))}
        <NavigationDrawer
          title="Fitora Management"
          trigger={
            <button type="button" className="adm-bottom-link" aria-label="Open full admin menu">
              <Menu size={18} strokeWidth={1.85} />
              <span>Menu</span>
            </button>
          }
        >
          <SidebarNav drawer role={role} unread={unread} />
        </NavigationDrawer>
      </nav>
    </div>
  );
}
