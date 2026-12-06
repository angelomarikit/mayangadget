import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { RequireAdmin } from './auth/RequireAdmin'
import { AdminShell } from './components/admin/AdminShell'
import { DemoProvider } from './demo/DemoProvider'
import { AdminLoginPage } from './features/admin/AdminLoginPage'
import { CollectionEditorPage, CollectionsPage, InventoryPage } from './features/admin/CatalogPages'
import { ContentEditorPage } from './features/admin/ContentEditorPage'
import { CustomerDetailPage, CustomerHistoryPage, CustomersPage } from './features/admin/CustomersPage'
import { DashboardPage } from './features/admin/DashboardPage'
import { FulfillmentPage } from './features/admin/FulfillmentPage'
import {
  AbandonedPage,
  AnalyticsPage,
  BlogEditorPage,
  BlogPage,
  DraftOrdersPage,
  WholesalePage,
  FeedbackPage,
  MediaPage,
  NavigationPage,
  PageEditorPage,
  PagesAdminPage,
  PreferencesPage,
  SettingsPage,
} from './features/admin/OperationsPages'
import { OrderDetailPage } from './features/admin/OrderDetailPage'
import { OrdersPage } from './features/admin/OrdersPage'
import { ProductEditorPage } from './features/admin/ProductEditorPage'
import { ProductsPage } from './features/admin/ProductsPage'
import { CartPage, CheckoutPage, CollectionDetailPage, CollectionIndexPage, ProductDetailPage, WholesaleStorePage } from './features/storefront/ShopPages'
import { StorePage, StorePageArticle } from './features/storefront/Storefront'
import { paths } from './lib/paths'

function RedirectLegacyStore() {
  const { pathname } = useLocation()
  const to = pathname === '/store' || pathname === '/store/' ? paths.home : pathname.replace(/^\/store/, '')
  return <Navigate to={to} replace />
}

export function App() {
  return (
    <DemoProvider>
      <Routes>
        <Route path={paths.home} element={<StorePage />} />
        <Route path={paths.collections} element={<CollectionIndexPage />} />
        <Route path={`${paths.collections}/:slug`} element={<CollectionDetailPage />} />
        <Route path="/products/:slug" element={<ProductDetailPage />} />
        <Route path={paths.cart} element={<CartPage />} />
        <Route path={paths.checkout} element={<CheckoutPage />} />
        <Route path={paths.wholesale} element={<WholesaleStorePage />} />
        <Route path="/pages/:slug" element={<StorePageArticle />} />
        <Route path="/store/*" element={<RedirectLegacyStore />} />

        <Route path={paths.adminLogin} element={<AdminLoginPage />} />
        <Route
          path="/admin"
          element={(
            <RequireAdmin>
              <AdminShell />
            </RequireAdmin>
          )}
        >
          <Route index element={<DashboardPage />} />
          <Route path="orders" element={<OrdersPage />} />
          <Route path="orders/drafts" element={<DraftOrdersPage />} />
          <Route path="orders/wholesale" element={<WholesalePage />} />
          <Route path="orders/abandoned" element={<AbandonedPage />} />
          <Route path="orders/:orderId" element={<OrderDetailPage />} />
          <Route path="fulfillment" element={<FulfillmentPage />} />
          <Route path="products" element={<ProductsPage />} />
          <Route path="products/new" element={<ProductEditorPage />} />
          <Route path="products/:productId" element={<ProductEditorPage />} />
          <Route path="collections" element={<CollectionsPage />} />
          <Route path="collections/new" element={<CollectionEditorPage key="new" />} />
          <Route path="collections/:collectionId" element={<CollectionEditorPage />} />
          <Route path="inventory" element={<InventoryPage />} />
          <Route path="customers" element={<CustomersPage />} />
          <Route path="customers/history" element={<CustomerHistoryPage />} />
          <Route path="customers/:customerId" element={<CustomerDetailPage />} />
          <Route path="content/media" element={<MediaPage />} />
          <Route path="content" element={<ContentEditorPage />} />
          <Route path="blog" element={<BlogPage />} />
          <Route path="blog/new" element={<BlogEditorPage key="new-post" />} />
          <Route path="blog/:postId" element={<BlogEditorPage />} />
          <Route path="analytics/:report" element={<AnalyticsPage />} />
          <Route path="feedback" element={<FeedbackPage />} />
          <Route path="online-store" element={<ContentEditorPage />} />
          <Route path="online-store/pages" element={<PagesAdminPage />} />
          <Route path="online-store/pages/new" element={<PageEditorPage key="new-page" />} />
          <Route path="online-store/pages/:pageId" element={<PageEditorPage />} />
          <Route path="online-store/blog" element={<BlogPage />} />
          <Route path="online-store/navigation" element={<NavigationPage />} />
          <Route path="online-store/preferences" element={<PreferencesPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="settings/:section" element={<SettingsPage />} />
        </Route>
        <Route path="*" element={<div className="grid min-h-screen place-items-center"><p>That page is not available.</p></div>} />
      </Routes>
    </DemoProvider>
  )
}