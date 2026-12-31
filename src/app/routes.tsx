import { lazy, Suspense } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { AppErrorBoundary } from "@/components/app-error-boundary";
import { StorefrontLayout } from "@/layouts/storefront-layout";
import { AdminLayout } from "@/layouts/admin-layout";
import { NotFoundPage, PlaceholderPage } from "@/features/shell/placeholder-page";
import { HomePage } from "@/features/catalog/home-page";
import { RequireAdminRoles, RequireAuth, RequireStaff } from "@/features/auth/auth-guards";
import { LoginPage, ResetPasswordPage, SignupPage, StaffLoginPage } from "@/features/auth/auth-pages";

const StyleguidePage = lazy(() => import("@/features/styleguide/styleguide-page").then(module => ({ default: module.StyleguidePage })));
const ProfilePage = lazy(() => import("@/features/account/profile-page").then(module => ({ default: module.ProfilePage })));
const ShopPage = lazy(() => import("@/features/catalog/shop-page").then(module => ({ default: module.ShopPage })));
const MenPage = lazy(() => import("@/features/catalog/men-page").then(module => ({ default: module.MenPage })));
const TryOnComingSoonPage = lazy(() => import("@/features/catalog/try-on-coming-soon").then(module => ({ default: module.TryOnComingSoonPage })));
const CategoriesPage = lazy(() => import("@/features/catalog/categories-page").then(module => ({ default: module.CategoriesPage })));
const ProductPage = lazy(() => import("@/features/catalog/product-page").then(module => ({ default: module.ProductPage })));
const CartPage = lazy(() => import("@/features/cart/shopping-pages").then(module => ({ default: module.CartPage })));
const WishlistPage = lazy(() => import("@/features/discovery/wishlist-page").then(module => ({ default: module.WishlistPage })));
const ForYouPage = lazy(() => import("@/features/discovery/for-you-page").then(module => ({ default: module.ForYouPage })));
const CheckoutPage = lazy(() => import("@/features/checkout/checkout-page").then(module => ({ default: module.CheckoutPage })));
const OrderHistoryPage = lazy(() => import("@/features/orders/order-pages").then(module => ({ default: module.OrderHistoryPage })));
const OrderDetailsPage = lazy(() => import("@/features/orders/order-pages").then(module => ({ default: module.OrderDetailsPage })));
const OrderConfirmationPage = lazy(() => import("@/features/orders/order-pages").then(module => ({ default: module.OrderConfirmationPage })));
const DashboardPage = lazy(() => import("@/features/admin/dashboard-page").then(module => ({ default: module.DashboardPage })));
const ProductsAdminPage = lazy(() => import("@/features/admin/products-admin").then(module => ({ default: module.ProductsAdminPage })));
const ProductEditorPage = lazy(() => import("@/features/admin/products-admin").then(module => ({ default: module.ProductEditorPage })));
const CategoriesAdminPage = lazy(() => import("@/features/admin/categories-admin").then(module => ({ default: module.CategoriesAdminPage })));
const OrdersAdminPage = lazy(() => import("@/features/admin/orders-admin").then(module => ({ default: module.OrdersAdminPage })));
const OrderAdminDetailPage = lazy(() => import("@/features/admin/orders-admin").then(module => ({ default: module.OrderAdminDetailPage })));
const CustomerMessagesPage = lazy(() => import("@/features/messages/messages-pages").then(module => ({ default: module.CustomerMessagesPage })));
const StaffInboxPage = lazy(() => import("@/features/messages/messages-pages").then(module => ({ default: module.StaffInboxPage })));
const StaffAdminPage = lazy(() => import("@/features/admin/staff-admin").then(module => ({ default: module.StaffAdminPage })));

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
          <Route path="orders" element={<RequireAdminRoles roles={["super_admin","admin","order_manager"]}><OrdersAdminPage /></RequireAdminRoles>} />
          <Route path="orders/:id" element={<RequireAdminRoles roles={["super_admin","admin","order_manager"]}><OrderAdminDetailPage /></RequireAdminRoles>} />
          <Route path="messages" element={<RequireAdminRoles roles={["super_admin","admin","order_manager","customer_support"]}><StaffInboxPage /></RequireAdminRoles>} />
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
            {storefrontPages.map(({path, ...page}) => <Route key={path} path={path} element={<PlaceholderPage {...page} />} />)}
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </Suspense>
  </AppErrorBoundary>;
}

