/**
 * Central route registry. Never scatter route strings across the app
 * (document/phase/04 §Routing). Grouped by audience.
 */
export const ROUTES = {
  // Public / customer
  home: '/',
  /** The shop feed. Always here, whether `/` is the feed or the landing page. */
  explore: '/explore',
  /** The landing page, always — for previews and marketing links, whatever `/` shows. */
  landing: '/landing',
  /** The Listee join / marketing home (new design) — see features/marketing. */
  join: '/join',
  nearby: '/nearby',
  deals: '/deals',
  orders: '/orders',
  wallet: '/wallet',
  notifications: '/notifications',
  profile: '/profile',
  favorites: '/favorites',
  /** Explore more: everything beyond the current shop — shops, favourites, account, help. */
  more: '/more',
  search: '/search',
  login: '/login',
  /** Business-owner login (mobile + PIN) — link shared privately with owners. */
  ownerLogin: '/business/login',
  /** A shop's staff on the web: mobile, PIN and the owner's code of the day. */
  staffLogin: '/business/staff-login',
  /** Admin login (mobile + PIN) — link shared privately with admins. */
  adminLogin: '/admin/login',
  /** Public business-owner sign-up (mobile + PIN). */
  ownerSignup: '/get-started',
  /** Business profile opened from a QR scan. */
  businessProfile: (slug = ':slug') => `/b/${slug}`,
  /** Book a table at a shop (floor plan, time, extras). */
  bookTable: (slug = ':slug') => `/b/${slug}/book`,
  /** The customer's table bookings. */
  bookings: '/bookings',
  booking: (id = ':id') => `/bookings/${id}`,
  /** Design a custom cake at a shop. */
  cakeBuilder: (slug = ':slug') => `/b/${slug}/cake`,
  /** The customer's custom cake orders. */
  cakeOrders: '/cake-orders',
  cakeOrder: (id = ':id') => `/cake-orders/${id}`,
  /** A shop's public review link — shared by the owner, no sign-in needed. */
  reviewLink: (slug = ':slug') => `/review/${slug}`,
  /** The bill behind the Pay button of a shop's WhatsApp payment message. */
  billPay: (id = ':id') => `/pay/${id}`,
  /** The shop's "View order" button on WhatsApp: /biz/cake-{uuid} or /biz/order-{uuid}. */
  bizLink: (ref = ':ref') => `/biz/${ref}`,
  /** WhatsApp recharge opened from the vendor app (Razorpay for one order, no sign-in). */
  whatsappRecharge: (id = ':id') => `/recharge/${id}`,

  /**
   * Legal pages. Public and signed-out reachable on purpose — payment providers
   * (and app stores) check these URLs load without an account.
   */
  terms: '/terms',
  privacy: '/privacy',
  refund: '/refund',
  /** Account deletion — the URL Google Play asks for. */
  deleteAccount: '/delete-account',
  /** Any page written in admin CMS pages (About, Contact, FAQs…). */
  page: (slug = ':slug') => `/p/${slug}`,

  // Business owner
  owner: {
    root: '/business',
    register: '/business/register',
    dashboard: '/business/dashboard',
    /** Every page outside the daily menu. */
    more: '/business/more',
    orders: '/business/orders',
    pos: '/business/pos',
    /** Quick order: table boxes → dish → qty → mobile → name, keyboard first. */
    quickOrder: '/business/quick-order',
    /** Receipt printer settings (Bluetooth name, connect, paper). */
    printer: '/business/printer',
    products: '/business/products',
    /** One tab of the menu page: categories or offers. */
    menuTab: (tab: string) => `/business/products?tab=${tab}`,
    rawStock: '/business/raw-stock',
    /** Staff and what each may do. */
    staff: '/business/staff',
    /** Khata (udhaar book). */
    khata: '/business/khata',
    /** Cash drawer, cash in/out and day close. */
    cash: '/business/cash',
    reports: '/business/reports',
    /** Entries hidden from Reports & history, to show again. */
    hiddenTransactions: '/business/hidden-transactions',
    /** Listee Pay: online payments from customers and their settlement. */
    listeePay: '/business/listee-pay',
    /** Owner alerts (discounts, cancellations, cash short…). */
    alerts: '/business/alerts',
    tables: '/business/tables',
    /** Table bookings: day view, floor plan editor, booking rules. */
    bookings: '/business/bookings',
    /** Custom cakes: orders, design gallery, rates and rules. */
    cakes: '/business/cakes',
    combos: '/business/combos',
    growSales: '/business/grow-sales',
    /** GST number, rate and how it shows on bills. */
    gst: '/business/gst',
    /** One game: the wheel (`spin`) or a Food Tower game. */
    games: '/business/games',
    game: (game: string) => `/business/games/${game}`,
    /** Who played and won it. */
    gameReport: (game: string) => `/business/games/${game}/report`,
    aiAdvisor: '/business/ai-advisor',
    offers: '/business/offers',
    analytics: '/business/analytics',
    reviews: '/business/reviews',
    loyalty: '/business/loyalty',
    rewards: '/business/rewards',
    redeem: '/business/redeem',
    /** Every offer customers got: taken or not. */
    customerOffers: '/business/customer-offers',
    qr: '/business/qr',
    profile: '/business/profile',
    followers: '/business/followers',
    customers: '/business/customers',
    reels: '/business/reels',
    notify: '/business/notify',
    whatsapp: '/business/whatsapp',
    subscription: '/business/subscription',
    personalLink: '/business/personal-link',
    /** The shop's bank account for direct payouts (Razorpay Route). */
    payouts: '/business/payouts',
    /** Settings home: one box per group, each opens its own page. */
    settings: '/business/settings',
    /** KOT per order type, final bill print, UPI QR on bills, WhatsApp bill. */
    settingsOrders: '/business/settings/orders',
    /** The shop's own layout of its printed bill. */
    settingsBill: '/business/settings/bill',
    /** Order alerts and sound. */
    settingsAlerts: '/business/settings/notifications',
    /** Shop closed, pause orders, delivery on/off. */
    settingsShop: '/business/settings/shop',
  },

  // Admin (Super Admin panel — Milestone 14)
  admin: {
    root: '/admin',
    dashboard: '/admin/dashboard',
    businesses: '/admin/businesses',
    /** A4 QR poster for one shop (no sidebar, prints clean). */
    businessPoster: (id: string) => `/admin/businesses/${id}/poster`,
    businessImport: '/admin/business-import',
    categories: '/admin/categories',
    categoryRequests: '/admin/category-requests',
    customers: '/admin/customers',
    offers: '/admin/offers',
    /** The wheel and the games of every shop; `?shop=` opens one. */
    plays: '/admin/plays',
    /** Listee Loot: which shops show it, and its language. */
    loot: '/admin/loot',
    reviews: '/admin/reviews',
    plans: '/admin/plans',
    revenue: '/admin/revenue',
    orders: '/admin/orders',
    payments: '/admin/payments',
    personalLinks: '/admin/personal-links',
    subscriptions: '/admin/subscriptions',
    vendorHealth: '/admin/vendor-health',
    qrScans: '/admin/qr-scans',
    enquiries: '/admin/enquiries',
    broadcast: '/admin/broadcast',
    banners: '/admin/banners',
    homeLayout: '/admin/home-layout',
    landingPage: '/admin/landing-page',
    seo: '/admin/seo',
    featureFlags: '/admin/feature-flags',
    ownerMenu: '/admin/owner-menu',
    menuPosition: '/admin/menu-position',
    settings: '/admin/settings',
    aiUsage: '/admin/ai',
    whatsapp: '/admin/whatsapp',
    /** One WhatsApp section: wallet, greetings, shop-billing, shops, messages, inbox, templates, auto, connection. */
    whatsappTab: (tab = ':tab') => `/admin/whatsapp/${tab}`,
    /** Shop payouts (Razorpay Route). */
    payouts: '/admin/payouts',
    /** Listee Pay settlements: mark shops' online money as sent to their bank. */
    listeePay: '/admin/listee-pay',
    cms: '/admin/cms',
    fraud: '/admin/fraud',
    auditLogs: '/admin/audit-logs',
    reports: '/admin/reports',
  },

  notFound: '*',
} as const
