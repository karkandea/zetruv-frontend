import { useStorefrontCopy } from './hooks/useStorefrontCopy'
import HomePage from './pages/HomePage'
import CookiePolicyPage from './pages/CookiePolicyPage'
import PopularGamePage from './pages/PopularGamePage'
import SearchPage from './pages/SearchPage'
import ProductDetailPage from './pages/ProductDetailPage'
import ProductDetailLoginPage from './pages/ProductDetailLoginPage'
import SpecialProductPage from './pages/SpecialProductPage'
import LeaderboardPage from './pages/LeaderboardPage'
import CartPage from './pages/CartPage'
import CheckoutPage from './pages/CheckoutPage'
import PaymentPage from './pages/PaymentPage'
import SharedOrderStatusPage from './pages/SharedOrderStatusPage'
import { PhysicalCartPage, PhysicalCheckoutPage, PhysicalPaymentPage, PhysicalOrderTrackingPage } from './pages/PhysicalPurchasePages'
import { LivePhysicalCatalogPage, LivePhysicalProductPage } from './pages/LivePhysicalPages'
import { ArticlesPage, ArticleDetailPage } from './pages/ArticlePages'
import { AccountEditProfilePage, AccountPasswordPage, AccountAddressesPage, AccountAddressFormPage, AccountFavoritesPage } from './pages/AccountPages'
import CustomerOrdersPage, { RequireOrderSession } from './pages/CustomerOrdersPage'
import Navbar from './components/Navbar'
import VerifyEmailPage from './pages/VerifyEmailPage'
import { isOrderRoute } from './services/orderRoutes'
import { GameAccountsPage, GameAccountListingPage, GameAccountDetailPage } from './pages/GameAccountPublicPages'
import {
  GameAccountCartPage,
  GameAccountCheckoutPage,
  GameAccountPaymentPage,
  GameAccountOrderDetailPage,
} from './pages/GameAccountPages'

function AccountOrderUnavailablePage() {
  const copy = useStorefrontCopy()
  return <div className="account-page"><Navbar variant="account" homepageMobileMenu />
    <main className="account-layout" style={{ display: 'block' }}>
      <section className="account-main" style={{ marginInline: 'auto', maxWidth: 720, padding: '40px 24px', textAlign: 'center' }}>
        <h1>{copy.orderDetailsUnavailable}</h1>
        <a href="/account/orders" className="account-btn account-btn--primary">{copy.myOrders}</a>
      </section>
    </main>
  </div>
}

export default function App() {
  const path = window.location.pathname.replace(/\/+$/, '') || '/'
  const params = new URLSearchParams(window.location.search)
  const page = <StorefrontRoute path={path} />
  // Explicit guest lookup is public and uses order-number + contact verification.
  // It must not be hidden behind the customer session gate.
  const publicGuestLookup = (path === '/order-status' || path === '/track-order') &&
    params.get('guest') === '1'
  return isOrderRoute(path) && !publicGuestLookup
    ? <RequireOrderSession>{page}</RequireOrderSession> : page
}

function StorefrontRoute({ path }) {
  const params = new URLSearchParams(window.location.search)
  const flow = params.get('flow')
  const kind = params.get('kind')

  if (path === '/cookies-policy') return <CookiePolicyPage />
  if (path === '/auth/verify-email') return <VerifyEmailPage />

  if (path === '/account' || path === '/my-account' || path === '/account/profile') return <AccountEditProfilePage canonicalize />
  if (path === '/account/edit') return <AccountEditProfilePage />
  if (path === '/account/password') return <AccountPasswordPage />

  const accountOrderPaymentMatch = path.match(/^\/account\/orders\/([^/]+)\/payment$/)
  if (accountOrderPaymentMatch) return <AccountOrderUnavailablePage />
  const accountOrderTrackingMatch = path.match(/^\/account\/orders\/([^/]+)\/tracking$/)
  if (accountOrderTrackingMatch) return <CustomerOrdersPage orderId={accountOrderTrackingMatch[1]} />
  const accountOrderUpdateMatch = path.match(/^\/account\/orders\/([^/]+)\/update-login$/)
  if (accountOrderUpdateMatch) return <AccountOrderUnavailablePage />
  const accountOrderDetailMatch = path.match(/^\/account\/orders\/([^/]+)$/)
  if (accountOrderDetailMatch) return <CustomerOrdersPage orderId={accountOrderDetailMatch[1]} />

  if (path === '/account/orders') return <CustomerOrdersPage />
  if (path === '/account/addresses/add') return <AccountAddressFormPage mode="add" />
  if (path === '/account/addresses/edit') return <AccountAddressFormPage mode="edit" />
  if (path === '/account/addresses' || path === '/account/address') return <AccountAddressesPage />
  if (path === '/account/favorites' || path === '/account/favourites') return <AccountFavoritesPage />
  if (path === '/leaderboard') return <LeaderboardPage />
  if (path === '/articles' || path === '/article') return <ArticlesPage />
  const gameMatch = path.match(/^\/game\/([^/]+)$/)
  if (gameMatch) return <PopularGamePage slug={decodeURIComponent(gameMatch[1])} />
  const articleDetailMatch = path.match(/^\/(?:articles|article)\/([^/]+)$/)
  if (articleDetailMatch) return <ArticleDetailPage slug={decodeURIComponent(articleDetailMatch[1])} />
  if (path === '/cart' && flow === 'account') return <GameAccountCartPage />
  if (path === '/checkout' && flow === 'account') return <GameAccountCheckoutPage />
  if (path === '/payment' && flow === 'account') return <GameAccountPaymentPage />

  if (path === '/merchandise') return <LivePhysicalCatalogPage />
  const physicalProductMatch = path.match(/^\/merchandise\/([^/]+)$/)
  if (physicalProductMatch) return <LivePhysicalProductPage slug={decodeURIComponent(physicalProductMatch[1])} />
  if (path === '/cart' && flow === 'physical') return <PhysicalCartPage />
  if (path === '/checkout' && flow === 'physical') return <PhysicalCheckoutPage />
  if (path === '/payment' && flow === 'physical') return <PhysicalPaymentPage state={params.get('state') || 'pending'} />
  if ((path === '/order-status' || path === '/track-order') && flow === 'physical') return <PhysicalOrderTrackingPage state={params.get('state') || 'shipped'} />

  if (path === '/cart') return <CartPage />
  if (path === '/checkout') return <CheckoutPage />
  if (path === '/payment') return <PaymentPage />
  if (path === '/order-status' || path === '/track-order') {
    return params.get('guest') === '1' ? <SharedOrderStatusPage /> : <CustomerOrdersPage />
  }

  const accountDetailMatch = path.match(/^\/game-accounts\/([^/]+)\/([^/]+)$/)
  if (accountDetailMatch) {
    return <GameAccountDetailPage gameSlug={decodeURIComponent(accountDetailMatch[1])} accountSlug={decodeURIComponent(accountDetailMatch[2])} />
  }

  const accountListingMatch = path.match(/^\/game-accounts\/([^/]+)$/)
  if (accountListingMatch) return <GameAccountListingPage gameSlug={decodeURIComponent(accountListingMatch[1])} />
  if (path === '/game-accounts') return <GameAccountsPage />

  const voucherProductMatch = path.match(/^\/product\/voucher\/([^/]+)$/)
  if (voucherProductMatch) return <SpecialProductPage type="voucher" slug={decodeURIComponent(voucherProductMatch[1])} />

  const gameItemMatch = path.match(/^\/product\/item\/([^/]+)$/)
  if (gameItemMatch) return <SpecialProductPage type="item" slug={decodeURIComponent(gameItemMatch[1])} />

  const jokiProductMatch = path.match(/^\/product\/joki\/([^/]+)$/)
  if (jokiProductMatch) return <SpecialProductPage type="joki" slug={decodeURIComponent(jokiProductMatch[1])} />

  const loginProductMatch = path.match(/^\/(?:product|product-detail)\/([^/]+)\/login$/)
    || path.match(/^\/product\/login\/([^/]+)$/)
  if (loginProductMatch) return <ProductDetailLoginPage slug={decodeURIComponent(loginProductMatch[1])} initialVariantId={params.get('variant') || ''} />

  const productMatch = path.match(/^\/(?:product|product-detail)\/([^/]+)$/)
  if (productMatch) return <ProductDetailPage slug={decodeURIComponent(productMatch[1])} initialVariantId={params.get('variant') || ''} />

  if (path === '/search/login' || path === '/categories/login') return <SearchPage mode="login" />
  if (path === '/search' || path === '/categories') return <SearchPage />
  return <HomePage />
}
