import { lazy } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { ROUTES } from '@/constants/routes'
import { lazyPage } from '@/app/lazyPage'
import { SuspenseOutlet } from '@/app/PageLoader'
import { CustomerLayout } from '@/layouts/CustomerLayout'
import { HomePage } from '@/pages/customer/HomePage'
import { LoginPage } from '@/pages/auth/LoginPage'
import { NotFoundPage } from '@/pages/NotFoundPage'
import { RequireAuth } from '@/features/auth/components/RequireAuth'
import { RequireRole } from '@/features/auth/components/RequireRole'
import { RedirectIfAuthenticated } from '@/features/auth/components/RedirectIfAuthenticated'
import { AppEntryRedirect } from '@/features/auth/components/AppEntryRedirect'
import { OwnerLayout } from '@/layouts/OwnerLayout'
import { OwnerEntry } from '@/pages/owner/OwnerEntry'
import { OwnerModuleGuard } from '@/features/owner/components/OwnerModuleGuard'
import { AdminLayout } from '@/layouts/AdminLayout'
import { HomeGate } from '@/features/landing/HomeGate'

// Code-split (Milestone 15): everything past the customer landing loads on demand,
// so the owner and admin apps never ship in the customer's first bundle.
const NearbyPage = lazyPage(() => import('@/pages/customer/NearbyPage'), 'NearbyPage')
const SearchPage = lazyPage(() => import('@/pages/customer/SearchPage'), 'SearchPage')
const BusinessProfilePage = lazyPage(() => import('@/pages/customer/BusinessProfilePage'), 'BusinessProfilePage')
const DealsPage = lazyPage(() => import('@/pages/customer/DealsPage'), 'DealsPage')
const OrdersHistoryPage = lazyPage(() => import('@/pages/customer/OrdersHistoryPage'), 'OrdersHistoryPage')
const WalletPage = lazyPage(() => import('@/pages/customer/WalletPage'), 'WalletPage')
const NotificationsPage = lazyPage(() => import('@/pages/customer/NotificationsPage'), 'NotificationsPage')
const ProfilePage = lazyPage(() => import('@/pages/customer/ProfilePage'), 'ProfilePage')
const FavoritesPage = lazyPage(() => import('@/pages/customer/FavoritesPage'), 'FavoritesPage')
const ExploreMorePage = lazyPage(() => import('@/pages/customer/ExploreMorePage'), 'ExploreMorePage')

const BusinessRegistrationPage = lazyPage(() => import('@/pages/owner/BusinessRegistrationPage'), 'BusinessRegistrationPage')
const OwnerDashboardPage = lazyPage(() => import('@/pages/owner/OwnerDashboardPage'), 'OwnerDashboardPage')
const ProductsPage = lazyPage(() => import('@/pages/owner/ProductsPage'), 'ProductsPage')
const TablesPage = lazyPage(() => import('@/pages/owner/TablesPage'), 'TablesPage')
const RawStockPage = lazyPage(() => import('@/pages/owner/RawStockPage'), 'RawStockPage')
const StaffPage = lazyPage(() => import('@/pages/owner/StaffPage'), 'StaffPage')
const KhataPage = lazyPage(() => import('@/pages/owner/KhataPage'), 'KhataPage')
const CashDrawerPage = lazyPage(() => import('@/pages/owner/CashDrawerPage'), 'CashDrawerPage')
const ReportsPage = lazyPage(() => import('@/pages/owner/ReportsPage'), 'ReportsPage')
const GstPage = lazyPage(() => import('@/pages/owner/GstPage'), 'GstPage')
const OwnerGamesPage = lazyPage(() => import('@/pages/owner/OwnerGamesPage'), 'OwnerGamesPage')
const OwnerMorePage = lazyPage(() => import('@/pages/owner/OwnerMorePage'), 'OwnerMorePage')
const AlertsPage = lazyPage(() => import('@/pages/owner/AlertsPage'), 'AlertsPage')
const CombosPage = lazyPage(() => import('@/pages/owner/CombosPage'), 'CombosPage')
const OwnerGamePage = lazyPage(() => import('@/pages/owner/OwnerGamePage'), 'OwnerGamePage')
const OwnerGameReportPage = lazyPage(() => import('@/pages/owner/OwnerGameReportPage'), 'OwnerGameReportPage')
const GrowSalesPage = lazyPage(() => import('@/pages/owner/GrowSalesPage'), 'GrowSalesPage')
const AiAdvisorPage = lazyPage(() => import('@/pages/owner/AiAdvisorPage'), 'AiAdvisorPage')
const OrdersPage = lazyPage(() => import('@/pages/owner/OrdersPage'), 'OrdersPage')
const PosPage = lazyPage(() => import('@/pages/owner/PosPage'), 'PosPage')
const QuickOrderPage = lazyPage(() => import('@/pages/owner/QuickOrderPage'), 'QuickOrderPage')
const BillDesignPage = lazyPage(() => import('@/pages/owner/BillDesignPage'), 'BillDesignPage')
const PrinterPage = lazyPage(() => import('@/pages/owner/PrinterPage'), 'PrinterPage')
const OffersPage = lazyPage(() => import('@/pages/owner/OffersPage'), 'OffersPage')
const LoyaltyPage = lazyPage(() => import('@/pages/owner/LoyaltyPage'), 'LoyaltyPage')
const RewardsPage = lazyPage(() => import('@/pages/owner/RewardsPage'), 'RewardsPage')
const AnalyticsPage = lazyPage(() => import('@/pages/owner/AnalyticsPage'), 'AnalyticsPage')
const OwnerReviewsPage = lazyPage(() => import('@/pages/owner/OwnerReviewsPage'), 'OwnerReviewsPage')
const SubscriptionPage = lazyPage(() => import('@/pages/owner/SubscriptionPage'), 'SubscriptionPage')
const PersonalLinkPage = lazyPage(() => import('@/pages/owner/PersonalLinkPage'), 'PersonalLinkPage')
const OwnerSettingsPage = lazyPage(() => import('@/pages/owner/OwnerSettingsPage'), 'OwnerSettingsPage')
const OrderKotSettingsPage = lazyPage(() => import('@/pages/owner/OwnerSettingsPage'), 'OrderKotSettingsPage')
const NotificationSettingsPage = lazyPage(() => import('@/pages/owner/OwnerSettingsPage'), 'NotificationSettingsPage')
const ShopAvailabilityPage = lazyPage(() => import('@/pages/owner/OwnerSettingsPage'), 'ShopAvailabilityPage')
const CustomerOffersPage = lazyPage(() => import('@/pages/owner/CustomerOffersPage'), 'CustomerOffersPage')
const RedeemPage = lazyPage(() => import('@/pages/owner/RedeemPage'), 'RedeemPage')
const QrPage = lazyPage(() => import('@/pages/owner/QrPage'), 'QrPage')
const OwnerProfilePage = lazyPage(() => import('@/pages/owner/OwnerProfilePage'), 'OwnerProfilePage')
const OwnerFollowersPage = lazyPage(() => import('@/pages/owner/OwnerFollowersPage'), 'OwnerFollowersPage')
const OwnerCustomersPage = lazyPage(() => import('@/pages/owner/OwnerCustomersPage'), 'OwnerCustomersPage')
const OwnerReelsPage = lazyPage(() => import('@/pages/owner/OwnerReelsPage'), 'OwnerReelsPage')
const OwnerNotifyPage = lazyPage(() => import('@/pages/owner/OwnerNotifyPage'), 'OwnerNotifyPage')
const OwnerWhatsAppPage = lazyPage(() => import('@/pages/owner/OwnerWhatsAppPage'), 'OwnerWhatsAppPage')
const ReviewLinkPage = lazyPage(() => import('@/pages/customer/ReviewLinkPage'), 'ReviewLinkPage')
const BillPayPage = lazyPage(() => import('@/pages/customer/BillPayPage'), 'BillPayPage')
const BizLinkPage = lazyPage(() => import('@/pages/BizLinkPage'), 'BizLinkPage')
const WhatsAppRechargePage = lazyPage(() => import('@/pages/owner/WhatsAppRechargePage'), 'WhatsAppRechargePage')

const AdminDashboardPage = lazyPage(() => import('@/pages/admin/AdminDashboardPage'), 'AdminDashboardPage')
const AdminBusinessesPage = lazyPage(() => import('@/pages/admin/AdminBusinessesPage'), 'AdminBusinessesPage')
const AdminBusinessImportPage = lazyPage(() => import('@/pages/admin/AdminBusinessImportPage'), 'AdminBusinessImportPage')
const AdminCategoriesPage = lazyPage(() => import('@/pages/admin/AdminCategoriesPage'), 'AdminCategoriesPage')
const AdminCategoryRequestsPage = lazyPage(() => import('@/pages/admin/AdminCategoryRequestsPage'), 'AdminCategoryRequestsPage')
const AdminCustomersPage = lazyPage(() => import('@/pages/admin/AdminCustomersPage'), 'AdminCustomersPage')
const AdminOffersPage = lazyPage(() => import('@/pages/admin/AdminOffersPage'), 'AdminOffersPage')
const AdminReviewsPage = lazyPage(() => import('@/pages/admin/AdminReviewsPage'), 'AdminReviewsPage')
const AdminPlansPage = lazyPage(() => import('@/pages/admin/AdminPlansPage'), 'AdminPlansPage')
const AdminRevenuePage = lazyPage(() => import('@/pages/admin/AdminRevenuePage'), 'AdminRevenuePage')
const AdminPaymentsPage = lazyPage(() => import('@/pages/admin/AdminPaymentsPage'), 'AdminPaymentsPage')
const AdminPersonalLinksPage = lazyPage(() => import('@/pages/admin/AdminPersonalLinksPage'), 'AdminPersonalLinksPage')
const AdminOrdersPage = lazyPage(() => import('@/pages/admin/AdminOrdersPage'), 'AdminOrdersPage')
const AdminBroadcastPage = lazyPage(() => import('@/pages/admin/AdminBroadcastPage'), 'AdminBroadcastPage')
const AdminBannersPage = lazyPage(() => import('@/pages/admin/AdminBannersPage'), 'AdminBannersPage')
const AdminHomeLayoutPage = lazyPage(() => import('@/pages/admin/AdminHomeLayoutPage'), 'AdminHomeLayoutPage')
const AdminLandingPage = lazyPage(() => import('@/pages/admin/AdminLandingPage'), 'AdminLandingPage')
const AdminSeoPage = lazyPage(() => import('@/pages/admin/AdminSeoPage'), 'AdminSeoPage')
const AdminFeatureFlagsPage =lazyPage(() => import('@/pages/admin/AdminFeatureFlagsPage'), 'AdminFeatureFlagsPage')
const AdminOwnerMenuPage = lazyPage(() => import('@/pages/admin/AdminOwnerMenuPage'), 'AdminOwnerMenuPage')
const AdminMenuPositionPage = lazyPage(() => import('@/pages/admin/AdminMenuPositionPage'), 'AdminMenuPositionPage')
const AdminCmsPage = lazyPage(() => import('@/pages/admin/AdminCmsPage'), 'AdminCmsPage')
const AdminFraudPage = lazyPage(() => import('@/pages/admin/AdminFraudPage'), 'AdminFraudPage')
const AdminAuditLogsPage = lazyPage(() => import('@/pages/admin/AdminAuditLogsPage'), 'AdminAuditLogsPage')
const AdminReportsPage = lazyPage(() => import('@/pages/admin/AdminReportsPage'), 'AdminReportsPage')
const AdminSettingsPage = lazyPage(() => import('@/pages/admin/AdminSettingsPage'), 'AdminSettingsPage')
const AdminAiPage = lazyPage(() => import('@/pages/admin/AdminAiPage'), 'AdminAiPage')
const AdminSubscriptionsPage = lazyPage(() => import('@/pages/admin/AdminSubscriptionsPage'), 'AdminSubscriptionsPage')
const AdminVendorHealthPage = lazyPage(() => import('@/pages/admin/AdminVendorHealthPage'), 'AdminVendorHealthPage')
const AdminLootPage = lazyPage(() => import('@/pages/admin/AdminLootPage'), 'AdminLootPage')
const AdminPlaysPage = lazyPage(() => import('@/pages/admin/AdminPlaysPage'), 'AdminPlaysPage')
const AdminQrScansPage = lazyPage(() => import('@/pages/admin/AdminQrScansPage'), 'AdminQrScansPage')
const BookTablePage = lazyPage(() => import('@/pages/customer/BookTablePage'), 'BookTablePage')
const MyBookingsPage = lazyPage(() => import('@/pages/customer/MyBookingsPage'), 'MyBookingsPage')
const BookingDetailPage = lazyPage(() => import('@/pages/customer/MyBookingsPage'), 'BookingDetailPage')
const OwnerBookingsPage = lazyPage(() => import('@/pages/owner/OwnerBookingsPage'), 'OwnerBookingsPage')
const CakeBuilderPage = lazyPage(() => import('@/pages/customer/CakeBuilderPage'), 'CakeBuilderPage')
const MyCakeOrdersPage = lazyPage(() => import('@/pages/customer/MyCakeOrdersPage'), 'MyCakeOrdersPage')
const CakeOrderPage = lazyPage(() => import('@/pages/customer/MyCakeOrdersPage'), 'CakeOrderPage')
const OwnerCakesPage = lazyPage(() => import('@/pages/owner/OwnerCakesPage'), 'OwnerCakesPage')
const JoinPage = lazyPage(() => import('@/pages/marketing/JoinPage'), 'JoinPage')
const GuideHubPage = lazyPage(() => import('@/pages/marketing/GuidePages'), 'GuideHubPage')
const GuidePage = lazyPage(() => import('@/pages/marketing/GuidePages'), 'GuidePage')
const CityHubPage = lazyPage(() => import('@/pages/marketing/LocalPages'), 'CityHubPage')
const CityPage = lazyPage(() => import('@/pages/marketing/LocalPages'), 'CityPage')
const TypeHubPage = lazyPage(() => import('@/pages/marketing/LocalPages'), 'TypeHubPage')
const TypePage = lazyPage(() => import('@/pages/marketing/LocalPages'), 'TypePage')
const ContactPage = lazyPage(() => import('@/pages/marketing/LocalPages'), 'ContactPage')
const AdminEnquiriesPage = lazyPage(() => import('@/pages/admin/AdminEnquiriesPage'), 'AdminEnquiriesPage')
const AdminPosterPage = lazyPage(() => import('@/pages/admin/AdminPosterPage'), 'AdminPosterPage')
const AdminWhatsAppPage = lazyPage(() => import('@/pages/admin/AdminWhatsAppPage'), 'AdminWhatsAppPage')
const AdminPayoutsPage = lazyPage(() => import('@/pages/admin/AdminPayoutsPage'), 'AdminPayoutsPage')
const AdminListeePayPage = lazyPage(() => import('@/pages/admin/AdminListeePayPage'), 'AdminListeePayPage')
const ListeePayPage = lazyPage(() => import('@/pages/owner/ListeePayPage'), 'ListeePayPage')
const HiddenTransactionsPage = lazyPage(() => import('@/pages/owner/ReportsPage'), 'HiddenTransactionsPage')
const OwnerPayoutsPage = lazyPage(() => import('@/pages/owner/OwnerPayoutsPage'), 'OwnerPayoutsPage')

// Legal pages. Lazy like everything else, but reachable signed-out: payment
// providers and app stores open these URLs cold.
const TermsPage = lazyPage(() => import('@/pages/legal/TermsPage'), 'TermsPage')
const PrivacyPolicyPage = lazyPage(() => import('@/pages/legal/PrivacyPolicyPage'), 'PrivacyPolicyPage')
const RefundPolicyPage = lazyPage(() => import('@/pages/legal/RefundPolicyPage'), 'RefundPolicyPage')
// The admin's CMS copy of a page; the built-in policy is its fallback.
// (React.lazy directly: lazyPage() components take no props.)
const CmsPageView = lazy(() => import('@/pages/legal/CmsPageView').then((m) => ({ default: m.CmsPageView })))

const LandingPage = lazyPage(() => import('@/pages/LandingPage'), 'LandingPage')
const OwnerSignupPage = lazyPage(() => import('@/pages/auth/OwnerSignupPage'), 'OwnerSignupPage')
const StaffLoginPage = lazyPage(() => import('@/pages/auth/StaffLoginPage'), 'StaffLoginPage')
const OwnerLoginPage = lazyPage(() => import('@/pages/auth/OwnerLoginPage'), 'OwnerLoginPage')
const UiShowcasePage = lazyPage(() => import('@/pages/dev/UiShowcasePage'), 'UiShowcasePage')

export function AppRouter() {
  return (
    <Routes>
      {/* Sign-in pages sit behind RedirectIfAuthenticated: an existing session
          skips the form and goes straight to that role's landing page — a
          business owner to their dashboard, an admin to the admin panel — while
          a visitor with no session gets the login form as before.

          It is also what lands a Google sign-in that fell back to the full-page
          redirect. That flow returns on a fresh page load, so the navigate()
          inside the login page's click handler is long gone; without this the
          user came back signed in and still looking at the sign-in button. */}
      <Route element={<RedirectIfAuthenticated />}>
        <Route path={ROUTES.login} element={<LoginPage />} />
      </Route>

      {/* The staff pages bounce staff only. A signed-in customer keeps the form,
          so they can sign in with owner credentials (or register a business)
          without having to sign out of their customer account first. */}
      <Route element={<RedirectIfAuthenticated roles={['business_owner', 'staff', 'admin']} />}>
        <Route
          path={ROUTES.ownerLogin}
          element={
            <SuspenseOutlet>
              <OwnerLoginPage />
            </SuspenseOutlet>
          }
        />
        <Route
          path={ROUTES.staffLogin}
          element={
            <SuspenseOutlet>
              <StaffLoginPage />
            </SuspenseOutlet>
          }
        />
        <Route
          path={ROUTES.ownerSignup}
          element={
            <SuspenseOutlet>
              <OwnerSignupPage />
            </SuspenseOutlet>
          }
        />
      </Route>
      {/* Admins share the single staff sign-in link with business owners. */}
      <Route path={ROUTES.adminLogin} element={<Navigate to={ROUTES.ownerLogin} replace />} />
      {/* Legal — outside every app shell so they render standalone for a visitor
          with no account (Razorpay onboarding, app store review). */}
      <Route
        path={ROUTES.terms}
        element={
          <SuspenseOutlet>
            <CmsPageView slug="terms" fallback={<TermsPage />} />
          </SuspenseOutlet>
        }
      />
      <Route
        path={ROUTES.privacy}
        element={
          <SuspenseOutlet>
            <CmsPageView slug="privacy" fallback={<PrivacyPolicyPage />} />
          </SuspenseOutlet>
        }
      />
      <Route
        path={ROUTES.refund}
        element={
          <SuspenseOutlet>
            <CmsPageView slug="refund" fallback={<RefundPolicyPage />} />
          </SuspenseOutlet>
        }
      />
      <Route
        path={ROUTES.deleteAccount}
        element={
          <SuspenseOutlet>
            <CmsPageView slug="delete-account" />
          </SuspenseOutlet>
        }
      />
      <Route
        path={ROUTES.page()}
        element={
          <SuspenseOutlet>
            <CmsPageView />
          </SuspenseOutlet>
        }
      />

      {/* A shop's review link — standalone like the legal pages: whoever opens
          it from WhatsApp has no account and shouldn't land in the app shell. */}
      <Route
        path={ROUTES.reviewLink()}
        element={
          <SuspenseOutlet>
            <ReviewLinkPage />
          </SuspenseOutlet>
        }
      />

      {/* The shop's "View order" button on WhatsApp → the order in the shop panel. */}
      <Route path={ROUTES.bizLink()} element={<BizLinkPage />} />

      {/* Pay a bill from the shop's WhatsApp payment message: standalone, no account needed. */}
      <Route
        path={ROUTES.billPay()}
        element={
          <SuspenseOutlet>
            <BillPayPage />
          </SuspenseOutlet>
        }
      />
      <Route
        path={ROUTES.whatsappRecharge()}
        element={
          <SuspenseOutlet>
            <WhatsAppRechargePage />
          </SuspenseOutlet>
        }
      />

      {import.meta.env.DEV && <Route path="/dev/ui" element={<UiShowcasePage />} />}

      {/* `/`: the landing page for signed-out visitors when the admin has
          chosen it, otherwise the customer shell with the shop feed. */}
      <Route path={ROUTES.home} element={<HomeGate />}>
        {/* Staff who open the app land in their own panel rather than on the
            customer home — see AppEntryRedirect for why entry only. */}
        <Route
          index
          element={
            <AppEntryRedirect>
              <HomePage />
            </AppEntryRedirect>
          }
        />
      </Route>

      {/* Book a table: full screen, its own header and sticky summary. */}
      <Route
        path={ROUTES.bookTable()}
        element={
          <SuspenseOutlet>
            <BookTablePage />
          </SuspenseOutlet>
        }
      />

      {/* Design a custom cake: full screen, its own header and price bar. */}
      <Route
        path={ROUTES.cakeBuilder()}
        element={
          <SuspenseOutlet>
            <CakeBuilderPage />
          </SuspenseOutlet>
        }
      />

      {/* Public marketing site: join page, guides, city and shop-type pages, contact.
          Pre-rendered to static HTML at build time (scripts/prerender.tsx). */}
      {(
        [
          [ROUTES.join, <JoinPage />],
          ['/guide', <GuideHubPage />],
          ['/guide/:slug', <GuidePage />],
          ['/pos-software', <CityHubPage />],
          ['/pos-software/:city', <CityPage />],
          ['/billing-software', <TypeHubPage />],
          ['/billing-software/:type', <TypePage />],
          ['/contact', <ContactPage />],
        ] as const
      ).map(([path, el]) => (
        <Route key={path} path={path} element={<SuspenseOutlet>{el}</SuspenseOutlet>} />
      ))}

      {/* The landing page whatever `/` shows: admin preview and marketing links. */}
      <Route
        path={ROUTES.landing}
        element={
          <SuspenseOutlet>
            <LandingPage />
          </SuspenseOutlet>
        }
      />

      {/* Customer app shell */}
      <Route element={<CustomerLayout />}>
        {/* Public browsing (no sign-in required) */}
        {/* The shop feed, always reachable — the landing page links here. */}
        <Route path={ROUTES.explore} element={<HomePage />} />
        <Route path={ROUTES.nearby} element={<NearbyPage />} />
        <Route path={ROUTES.deals} element={<DealsPage />} />
        <Route path={ROUTES.search} element={<SearchPage />} />
        <Route path={ROUTES.businessProfile()} element={<BusinessProfilePage />} />
        <Route path={ROUTES.more} element={<ExploreMorePage />} />

        {/* Requires an authenticated customer */}
        <Route element={<RequireAuth />}>
          <Route path={ROUTES.orders} element={<OrdersHistoryPage />} />
          <Route path={ROUTES.bookings} element={<MyBookingsPage />} />
          <Route path={ROUTES.booking()} element={<BookingDetailPage />} />
          <Route path={ROUTES.cakeOrders} element={<MyCakeOrdersPage />} />
          <Route path={ROUTES.cakeOrder()} element={<CakeOrderPage />} />
          <Route path={ROUTES.wallet} element={<WalletPage />} />
          <Route path={ROUTES.notifications} element={<NotificationsPage />} />
          <Route path={ROUTES.profile} element={<ProfilePage />} />
          <Route path={ROUTES.favorites} element={<FavoritesPage />} />
        </Route>
      </Route>

      {/* Business owner app (document/phase/07) */}
      <Route element={<RequireAuth />}>
        <Route element={<RequireRole allow="business_owner" />}>
          <Route path={ROUTES.owner.register} element={<BusinessRegistrationPage />} />
        </Route>
        {/* Staff use the same panel; OwnerLayout opens only what the owner ticked. */}
        <Route element={<RequireRole allow={['business_owner', 'staff']} />}>
          <Route path={ROUTES.owner.root} element={<OwnerEntry />} />
          <Route element={<OwnerLayout />}>
            <Route path={ROUTES.owner.dashboard} element={<OwnerDashboardPage />} />
            <Route path={ROUTES.owner.orders} element={<OwnerModuleGuard module="orders"><OrdersPage /></OwnerModuleGuard>} />
            <Route path={ROUTES.owner.pos} element={<OwnerModuleGuard module="orders"><PosPage /></OwnerModuleGuard>} />
            <Route path={ROUTES.owner.quickOrder} element={<OwnerModuleGuard module="orders"><QuickOrderPage /></OwnerModuleGuard>} />
            <Route path={ROUTES.owner.printer} element={<OwnerModuleGuard module="orders"><PrinterPage /></OwnerModuleGuard>} />
            <Route path={ROUTES.owner.products} element={<OwnerModuleGuard module="products"><ProductsPage /></OwnerModuleGuard>} />
            <Route path={ROUTES.owner.tables} element={<OwnerModuleGuard module="tables"><TablesPage /></OwnerModuleGuard>} />
            <Route path={ROUTES.owner.rawStock} element={<OwnerModuleGuard module="inventory"><RawStockPage /></OwnerModuleGuard>} />
            <Route path={ROUTES.owner.staff} element={<StaffPage />} />
            <Route path={ROUTES.owner.khata} element={<OwnerModuleGuard module="orders"><KhataPage /></OwnerModuleGuard>} />
            <Route path={ROUTES.owner.cash} element={<OwnerModuleGuard module="orders"><CashDrawerPage /></OwnerModuleGuard>} />
            <Route path={ROUTES.owner.reports} element={<OwnerModuleGuard module="orders"><ReportsPage /></OwnerModuleGuard>} />
            <Route path={ROUTES.owner.hiddenTransactions} element={<OwnerModuleGuard module="orders"><HiddenTransactionsPage /></OwnerModuleGuard>} />
            <Route path={ROUTES.owner.listeePay} element={<OwnerModuleGuard module="orders"><ListeePayPage /></OwnerModuleGuard>} />
            <Route path={ROUTES.owner.more} element={<OwnerMorePage />} />
            <Route path={ROUTES.owner.alerts} element={<AlertsPage />} />
            <Route path={ROUTES.owner.bookings} element={<OwnerModuleGuard module="tables"><OwnerBookingsPage /></OwnerModuleGuard>} />
            <Route path={ROUTES.owner.cakes} element={<OwnerModuleGuard module="custom_cakes"><OwnerCakesPage /></OwnerModuleGuard>} />
            <Route path={ROUTES.owner.combos} element={<OwnerModuleGuard module="combos"><CombosPage /></OwnerModuleGuard>} />
            <Route path={ROUTES.owner.growSales} element={<OwnerModuleGuard module="grow_sales"><GrowSalesPage /></OwnerModuleGuard>} />
            <Route path={ROUTES.owner.games} element={<OwnerModuleGuard module="spin_rewards"><OwnerGamesPage /></OwnerModuleGuard>} />
            <Route path={ROUTES.owner.game(':game')} element={<OwnerModuleGuard module="spin_rewards"><OwnerGamePage /></OwnerModuleGuard>} />
            <Route path={ROUTES.owner.gameReport(':game')} element={<OwnerModuleGuard module="spin_rewards"><OwnerGameReportPage /></OwnerModuleGuard>} />
            <Route path={ROUTES.owner.aiAdvisor} element={<AiAdvisorPage />} />
            <Route path={ROUTES.owner.offers} element={<OwnerModuleGuard module="spin_rewards"><OffersPage /></OwnerModuleGuard>} />
            <Route path={ROUTES.owner.loyalty} element={<OwnerModuleGuard module="loyalty"><LoyaltyPage /></OwnerModuleGuard>} />
            <Route path={ROUTES.owner.rewards} element={<OwnerModuleGuard module="rewards"><RewardsPage /></OwnerModuleGuard>} />
            <Route path={ROUTES.owner.analytics} element={<OwnerModuleGuard module="analytics"><AnalyticsPage /></OwnerModuleGuard>} />
            <Route path={ROUTES.owner.reviews} element={<OwnerModuleGuard module="reviews"><OwnerReviewsPage /></OwnerModuleGuard>} />
            <Route path={ROUTES.owner.customers} element={<OwnerModuleGuard module="customers"><OwnerCustomersPage /></OwnerModuleGuard>} />
            <Route path={ROUTES.owner.reels} element={<OwnerModuleGuard module="reels"><OwnerReelsPage /></OwnerModuleGuard>} />
            <Route path={ROUTES.owner.notify} element={<OwnerModuleGuard module="notifications"><OwnerNotifyPage /></OwnerModuleGuard>} />
            <Route path={ROUTES.owner.whatsapp} element={<OwnerModuleGuard module="whatsapp" planLock={false}><OwnerWhatsAppPage /></OwnerModuleGuard>} />
            <Route path={ROUTES.owner.gst} element={<GstPage />} />
            <Route path={ROUTES.owner.subscription} element={<SubscriptionPage />} />
            <Route path={ROUTES.owner.personalLink} element={<PersonalLinkPage />} />
            <Route path={ROUTES.owner.payouts} element={<OwnerPayoutsPage />} />
            <Route path={ROUTES.owner.settings} element={<OwnerSettingsPage />} />
            <Route path={ROUTES.owner.settingsOrders} element={<OwnerModuleGuard module="orders"><OrderKotSettingsPage /></OwnerModuleGuard>} />
            <Route path={ROUTES.owner.settingsBill} element={<OwnerModuleGuard module="orders"><BillDesignPage /></OwnerModuleGuard>} />
            <Route path={ROUTES.owner.settingsAlerts} element={<NotificationSettingsPage />} />
            <Route path={ROUTES.owner.settingsShop} element={<ShopAvailabilityPage />} />
            <Route path={ROUTES.owner.customerOffers} element={<OwnerModuleGuard module="spin_rewards"><CustomerOffersPage /></OwnerModuleGuard>} />
            <Route path={ROUTES.owner.redeem} element={<OwnerModuleGuard module="redeem"><RedeemPage /></OwnerModuleGuard>} />
            <Route path={ROUTES.owner.qr} element={<OwnerModuleGuard module="qr"><QrPage /></OwnerModuleGuard>} />
            <Route path={ROUTES.owner.profile} element={<OwnerProfilePage />} />
            {/* Core, like Dashboard — an owner can always see who follows them. */}
            <Route path={ROUTES.owner.followers} element={<OwnerFollowersPage />} />
          </Route>
        </Route>
      </Route>

      {/* Super Admin panel (document/phase/14) — role:admin */}
      <Route element={<RequireAuth />}>
        <Route element={<RequireRole allow="admin" />}>
          {/* Full-page print studio: outside the admin chrome so only the poster prints. */}
          <Route
            path="/admin/businesses/:id/poster"
            element={
              <SuspenseOutlet>
                <AdminPosterPage />
              </SuspenseOutlet>
            }
          />
          <Route element={<AdminLayout />}>
            <Route path={ROUTES.admin.root} element={<AdminDashboardPage />} />
            <Route path={ROUTES.admin.dashboard} element={<AdminDashboardPage />} />
            <Route path={ROUTES.admin.businesses} element={<AdminBusinessesPage />} />
            <Route path={ROUTES.admin.businessImport} element={<AdminBusinessImportPage />} />
            <Route path={ROUTES.admin.categories} element={<AdminCategoriesPage />} />
            <Route path={ROUTES.admin.categoryRequests} element={<AdminCategoryRequestsPage />} />
            <Route path={ROUTES.admin.customers} element={<AdminCustomersPage />} />
            <Route path={ROUTES.admin.offers} element={<AdminOffersPage />} />
            <Route path={ROUTES.admin.reviews} element={<AdminReviewsPage />} />
            <Route path={ROUTES.admin.plans} element={<AdminPlansPage />} />
            <Route path={ROUTES.admin.revenue} element={<AdminRevenuePage />} />
            <Route path={ROUTES.admin.orders} element={<AdminOrdersPage />} />
            <Route path={ROUTES.admin.payments} element={<AdminPaymentsPage />} />
            <Route path={ROUTES.admin.personalLinks} element={<AdminPersonalLinksPage />} />
            <Route path={ROUTES.admin.broadcast} element={<AdminBroadcastPage />} />
            <Route path={ROUTES.admin.banners} element={<AdminBannersPage />} />
            <Route path={ROUTES.admin.homeLayout} element={<AdminHomeLayoutPage />} />
            <Route path={ROUTES.admin.landingPage} element={<AdminLandingPage />} />
            <Route path={ROUTES.admin.seo} element={<AdminSeoPage />} />
            <Route path={ROUTES.admin.featureFlags} element={<AdminFeatureFlagsPage />} />
            <Route path={ROUTES.admin.ownerMenu} element={<AdminOwnerMenuPage />} />
            <Route path={ROUTES.admin.menuPosition} element={<AdminMenuPositionPage />} />
            <Route path={ROUTES.admin.cms} element={<AdminCmsPage />} />
            <Route path={ROUTES.admin.fraud} element={<AdminFraudPage />} />
            <Route path={ROUTES.admin.auditLogs} element={<AdminAuditLogsPage />} />
            <Route path={ROUTES.admin.reports} element={<AdminReportsPage />} />
            <Route path={ROUTES.admin.settings} element={<AdminSettingsPage />} />
            <Route path={ROUTES.admin.aiUsage} element={<AdminAiPage />} />
            <Route path={ROUTES.admin.whatsapp} element={<AdminWhatsAppPage />} />
            <Route path={ROUTES.admin.whatsappTab()} element={<AdminWhatsAppPage />} />
            <Route path={ROUTES.admin.payouts} element={<AdminPayoutsPage />} />
            <Route path={ROUTES.admin.listeePay} element={<AdminListeePayPage />} />
            <Route path={ROUTES.admin.subscriptions} element={<AdminSubscriptionsPage />} />
            <Route path={ROUTES.admin.vendorHealth} element={<AdminVendorHealthPage />} />
            <Route path={ROUTES.admin.qrScans} element={<AdminQrScansPage />} />
            <Route path={ROUTES.admin.plays} element={<AdminPlaysPage />} />
            <Route path={ROUTES.admin.loot} element={<AdminLootPage />} />
            <Route path={ROUTES.admin.enquiries} element={<AdminEnquiriesPage />} />
          </Route>
        </Route>
      </Route>

      <Route path={ROUTES.notFound} element={<NotFoundPage />} />
    </Routes>
  )
}
