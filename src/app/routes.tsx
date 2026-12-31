import { lazy, Suspense } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { AppErrorBoundary } from "@/components/app-error-boundary";
import { StorefrontLayout } from "@/layouts/storefront-layout";
import { AdminLayout } from "@/layouts/admin-layout";
import { NotFoundPage, PlaceholderPage } from "@/features/shell/placeholder-page";
import { HomePage } from "@/features/catalog/home-page";
import { RequireAdminRoles, RequireAuth, RequireStaff } from "@/features/auth/auth-guards";
import { LoginPage, ResetPasswordPage, SignupPage, StaffLoginPage } from "@/features/auth/auth-pages";

const StyleguidePage = lazy(() => import("@/features/styleguide/styleguide-page").then(m => ({ default: m.StyleguidePage })));
const ProfilePage = lazy(() => import("@/features/account/profile-page").then(m => ({ default: m.ProfilePage })));
const ShopPage = lazy(() => import("@/features/catalog/shop-page").then(m => ({ default: m.ShopPage })));
const MenPage = lazy(() => import("@/features/catalog/men-page").then(m => ({ default: m.MenPage })));
const TryOnComingSoonPage = lazy(() => import("@/features/catalog/try-on-coming-soon").then(m => ({ default: m.TryOnComingSoonPage })));
const CategoriesPage = lazy(() => import("@/features/catalog/categories-page").then(m => ({ default: m.CategoriesPage })));
const ProductPage = lazy(() => import("@/features/catalog/product-page").then(m => ({ default: m.ProductPage })));
const CartPage = lazy(() => import("@/features/cart/shopping-pages").then(m => ({ default: m.CartPage })));
const WishlistPage = lazy(() => import("@/features/discovery/wishlist-page").then(m => ({ default: m.WishlistPage })));
const ForYouPage = lazy(() => import("@/features/discovery/for-you-page").then(m => ({ default: m.ForYouPage })));
const CheckoutPage = lazy(() => import("@/features/checkout/checkout-page").then(m => ({ default: m.CheckoutPage })));
const OrderHistoryPage = lazy(() => import("@/features/orders/order-pages").then(m => ({ default: m.OrderHistoryPage })));
const OrderDetailsPage = lazy(() => import("@/features/orders/order-pages").then(m => ({ default: m.OrderDetailsPage })));
const OrderConfirmationPage = lazy(() => import("@/features/orders/order-pages").then(m => ({ default: m.OrderConfirmationPage })));
const CmsPageView = lazy(() => import("@/features/cms/cms-page").then(m => ({ default: m.CmsPageView })));

const DashboardPage = lazy(() => import("@/features/admin/dashboard-page").then(m => ({ default: m.DashboardPage })));
const ProductsAdminPage = lazy(() => import("@/features/admin/products-admin").then(m => ({ default: m.ProductsAdminPage })));
const ProductEditorPage = lazy(() => import("@/features/admin/products-admin").then(m => ({ default: m.ProductEditorPage })));
const CategoriesAdminPage = lazy(() => import("@/features/admin/categories-admin").then(m => ({ default: m.CategoriesAdminPage })));
const CollectionsAdminPage = lazy(() => import("@/features/admin/collections-admin").then(m => ({ default: m.CollectionsAdminPage })));
const InventoryAdminPage = lazy(() => import("@/features/admin/inventory-admin").then(m => ({ default: m.InventoryAdminPage })));
const OrdersAdminPage = lazy(() => import("@/features/admin/orders-admin").then(m => ({ default: m.OrdersAdminPage })));
const OrderAdminDetailPage = lazy(() => import("@/features/admin/orders-admin").then(m => ({ default: m.OrderAdminDetailPage })));
const CustomersAdminPage = lazy(() => import("@/features/admin/customers-admin").then(m => ({ default: m.CustomersAdminPage })));
const CouponsAdminPage = lazy(() => import("@/features/admin/coupons-admin").then(m => ({ default: m.CouponsAdminPage })));
const CmsAdminPage = lazy(() => import("@/features/admin/cms-admin").then(m => ({ default: m.CmsAdminPage })));
const ReviewsAdminPage = lazy(() => import("@/features/admin/reviews-admin").then(m => ({ default: m.ReviewsAdminPage })));
const ReportsAdminPage = lazy(() => import("@/features/admin/reports-admin").then(m => ({ default: m.ReportsAdminPage })));
const SettingsAdminPage = lazy(() => import("@/features/admin/settings-admin").then(m => ({ default: m.SettingsAdminPage })));
const CustomerMessagesPage = lazy(() => import("@/features/messages/messages-pages").then(m => ({ default: m.CustomerMessagesPage })));
const StaffInboxPage = lazy(() => import("@/features/messages/messages-pages").then(m => ({ default: m.StaffInboxPage })));
const StaffAdminPage = lazy(() => import("@/features/admin/staff-admin").then(m => ({ default: m.StaffAdminPage })));

const storefrontPages = [
  { path: "product/:slug/try-on", title: "3D try-on", description: "Reserved for the teammate’s try-on interface." },
];

export function AppRoutes() {
  const { pathname } = useLocation();
  return <AppErrorBoundary key={pathname}>
    <Suspense fallback={<div className="route-loading" role="status" aria-label="Loading page"><span className="route-skeleton route-skeleton-kicker"/><span className="route-skeleton route-skeleton-title"/><span className="route-skeleton route-skeleton-copy"/><span className="route-skeleton route-skeleton-grid"><i/><i/><i/></span></div>}>
      <Routes>
        <Route path="/styleguide" element={<StyleguidePage />} />
        <Route path="/fitora/admin/login" element={<StaffLoginPage />} />
        <Route path="/fitora/admin" element={<RequireStaff><AdminLayout /></RequireStaff>}>
          <Route index element={<RequireAdminRoles roles={["super_admin","admin","order_manager"]}><DashboardPage /></RequireAdminRoles>} />
          <Route path="products" element={<RequireAdminRoles roles={["super_admin","admin","product_manager","inventory_manager"]}><ProductsAdminPage /></RequireAdminRoles>} />
          <Route path="products/new" element={<RequireAdminRoles roles={["super_admin","admin","product_manager"]}><ProductEditorPage /></RequireAdminRoles>} />
          <Route path="products/:id/edit" element={<RequireAdminRoles roles={["super_admin","admin","product_manager","inventory_manager"]}><ProductEditorPage /></RequireAdminRoles>} />
          <Route path="categories" element={<RequireAdminRoles roles={["super_admin","admin","product_manager"]}><CategoriesAdminPage /></RequireAdminRoles>} />
          <Route path="collections" element={<RequireAdminRoles roles={["super_admin","admin","product_manager"]}><CollectionsAdminPage /></RequireAdminRoles>} />
          <Route path="inventory" element={<RequireAdminRoles roles={["super_admin","admin","product_manager","inventory_manager"]}><InventoryAdminPage /></RequireAdminRoles>} />
          <Route path="orders" element={<RequireAdminRoles roles={["super_admin","admin","order_manager"]}><OrdersAdminPage /></RequireAdminRoles>} />
          <Route path="orders/:id" element={<RequireAdminRoles roles={["super_admin","admin","order_manager"]}><OrderAdminDetailPage /></RequireAdminRoles>} />
          <Route path="customers" element={<RequireAdminRoles roles={["super_admin","admin","order_manager"]}><CustomersAdminPage /></RequireAdminRoles>} />
          <Route path="coupons" element={<RequireAdminRoles roles={["super_admin","admin"]}><CouponsAdminPage /></RequireAdminRoles>} />
          <Route path="cms" element={<RequireAdminRoles roles={["super_admin","admin"]}><CmsAdminPage /></RequireAdminRoles>} />
          <Route path="reviews" element={<RequireAdminRoles roles={["super_admin","admin","order_manager","customer_support"]}><ReviewsAdminPage /></RequireAdminRoles>} />
          <Route path="messages" element={<RequireAdminRoles roles={["super_admin","admin","order_manager","customer_support"]}><StaffInboxPage /></RequireAdminRoles>} />
          <Route path="reports" element={<RequireAdminRoles roles={["super_admin","admin","order_manager"]}><ReportsAdminPage /></RequireAdminRoles>} />
          <Route path="settings" element={<RequireAdminRoles roles={["super_admin","admin"]}><SettingsAdminPage /></RequireAdminRoles>} />
          <Route path="staff" element={<RequireAdminRoles roles={["super_admin"]}><StaffAdminPage /></RequireAdminRoles>} />
          <Route path="*" element={<NotFoundPage admin />} />
        </Route>
        <Route element={<StorefrontLayout />}>
          <Route path="/" element={<Navigate to="/fitora" replace />} />
          <Route path="/fitora">
            <Route index element={<HomePage />} />
            <Route path="shop" element={<ShopPage />} />
            <Route path="men" element={<MenPage />} />
            <Route path="try-on" element={<TryOnComingSoonPage />} />
            <Route path="categories" element={<CategoriesPage />} />
            <Route path="category/:slug" element={<CategoriesPage redirectToShop />} />
            <Route path="product/:slug" element={<ProductPage />} />
            <Route path="pages/:slug" element={<CmsPageView />} />
            <Route path="cart" element={<CartPage />} />
            <Route path="wishlist" element={<WishlistPage />} />
            <Route path="for-you" element={<ForYouPage />} />
            <Route path="checkout" element={<CheckoutPage />} />
            <Route path="orders/:id/confirmation" element={<OrderConfirmationPage />} />
            <Route path="login" element={<LoginPage />} />
            <Route path="signup" element={<SignupPage />} />
            <Route path="forgot-password" element={<ResetPasswordPage />} />
            <Route element={<RequireAuth />}>
              <Route path="account" element={<ProfilePage />} />
              <Route path="account/orders" element={<OrderHistoryPage />} />
              <Route path="account/orders/:id" element={<OrderDetailsPage />} />
              <Route path="account/messages" element={<CustomerMessagesPage />} />
            </Route>
            {storefrontPages.map(({ path, ...page }) => <Route key={path} path={path} element={<PlaceholderPage {...page} />} />)}
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </Suspense>
  </AppErrorBoundary>;
}
