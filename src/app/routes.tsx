import { lazy, Suspense } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { AppErrorBoundary } from "@/components/app-error-boundary";
import { StorefrontLayout } from "@/layouts/storefront-layout";
import { AdminLayout } from "@/layouts/admin-layout";
import { NotFoundPage, PlaceholderPage } from "@/features/shell/placeholder-page";
import { BrandMark } from "@/components/brand-mark";
import { Link } from "react-router-dom";

const StyleguidePage = lazy(() => import("@/features/styleguide/styleguide-page").then(module => ({ default: module.StyleguidePage })));
const ProfilePage = lazy(() => import("@/features/account/profile-page").then(module => ({ default: module.ProfilePage })));
const HomePage = lazy(() => import("@/features/catalog/home-page").then(module => ({ default: module.HomePage })));
const ShopPage = lazy(() => import("@/features/catalog/shop-page").then(module => ({ default: module.ShopPage })));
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

const storefrontPages = [
  { path: "product/:slug/try-on", title: "3D try-on", description: "Reserved for the teammate’s try-on interface." },
  { path: "login", title: "Customer login", description: "Customer sign-in will appear here.", links: [{to:"/fitora/signup",label:"Create an account"},{to:"/fitora/forgot-password",label:"Forgot password"}] },
  { path: "signup", title: "Create an account", description: "Customer registration will appear here.", links: [{to:"/fitora/login",label:"Customer login"}] },
  { path: "forgot-password", title: "Forgot password", description: "Password reset requests will appear here." },
  { path: "reset-password", title: "Reset password", description: "The password reset form will appear here." },
];

function AdminLoginPage() {
  return <main className="admin-login-page">
    <Link to="/fitora" className="store-brand"><BrandMark /><span>FITORA</span></Link>
    <div className="login-panel">
      <div className="page-kicker">Management</div>
      <h1>Staff login</h1>
      <p>Staff sign-in will appear here.</p>
      <div className="placeholder-note">Page placeholder</div>
      <div className="placeholder-links"><Link to="/fitora">Back to storefront</Link></div>
    </div>
  </main>;
}

export function AppRoutes() {
  const { pathname } = useLocation();
  return <AppErrorBoundary key={pathname}>
    <Suspense fallback={<div className="route-loading" role="status">Loading page…</div>}>
      <Routes>
        <Route path="/styleguide" element={<StyleguidePage />} />
        <Route path="/fitora/admin/login" element={<AdminLoginPage />} />
        <Route path="/fitora/admin" element={<AdminLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="products" element={<ProductsAdminPage />} />
          <Route path="products/new" element={<ProductEditorPage />} />
          <Route path="products/:id/edit" element={<ProductEditorPage />} />
          <Route path="categories" element={<CategoriesAdminPage />} />
          <Route path="orders" element={<OrdersAdminPage />} />
          <Route path="orders/:id" element={<OrderAdminDetailPage />} />
          <Route path="messages" element={<StaffInboxPage />} />
          <Route path="staff" element={<PlaceholderPage admin title="Staff management unavailable" description="Main-admin account management is not connected." />} />
          <Route path="*" element={<NotFoundPage admin />} />
        </Route>
        <Route element={<StorefrontLayout />}>
          <Route path="/" element={<Navigate to="/fitora" replace />} />
          <Route path="/fitora">
            <Route index element={<HomePage />} />
            <Route path="shop" element={<ShopPage />} />
            <Route path="categories" element={<CategoriesPage />} />
            <Route path="category/:slug" element={<CategoriesPage redirectToShop />} />
            <Route path="product/:slug" element={<ProductPage />} />
            <Route path="cart" element={<CartPage />} />
            <Route path="wishlist" element={<WishlistPage />} />
            <Route path="for-you" element={<ForYouPage />} />
            <Route path="checkout" element={<CheckoutPage />} />
            <Route path="orders/:id/confirmation" element={<OrderConfirmationPage />} />
            <Route path="account/orders" element={<OrderHistoryPage />} />
            <Route path="account/orders/:id" element={<OrderDetailsPage />} />
            <Route path="account/messages" element={<CustomerMessagesPage />} />
            <Route path="account" element={<ProfilePage />} />
            {storefrontPages.map(({path, ...page}) => <Route key={path} path={path} element={<PlaceholderPage {...page} />} />)}
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </Suspense>
  </AppErrorBoundary>;
}

