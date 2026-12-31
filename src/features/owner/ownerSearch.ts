import type { LucideIcon } from 'lucide-react'
import { Bell, ChefHat, Clock, CreditCard, Globe, Image, MessageCircle, Percent, Printer, QrCode, ReceiptText, Store, Truck, Volume2, Wallet } from 'lucide-react'
import { ROUTES } from '@/constants/routes'
import type { OwnerModuleId } from './ownerNav'

const R = ROUTES.owner

export interface OwnerSetting {
  /** The page, and the part of it that opens (its id). */
  to: string
  part?: string
  label: string
  /** Where it is, in the menu's own words. */
  page: string
  icon: LucideIcon
  module?: OwnerModuleId
  /** Other words a shop may type, Hinglish too. */
  words: string
}

/** Parts of a page that open straight from the search; `part` is the id on the page. */
export const OWNER_SETTINGS: OwnerSetting[] = [
  { to: R.gst, part: 'upi', label: 'UPI ID and QR', page: 'GST billing & UPI', icon: QrCode, words: 'upi qr code gpay google pay phonepe paytm bhim payment scan paisa vpa' },
  { to: R.settingsOrders, part: 'pay-ways', label: 'Ways to pay: Listee Pay, cash, your UPI', page: 'Order & KOT', icon: Wallet, module: 'orders', words: 'payment cash upi listee pay pay now pay later paid by itself received auto paisa online' },
  { to: R.settingsOrders, part: 'same-bill', label: 'Second order on the same bill', page: 'Order & KOT', icon: ReceiptText, module: 'orders', words: 'repeat order again same bill join add hours second order dobara' },
  { to: R.gst, part: 'gst', label: 'GST number and rate', page: 'GST billing & UPI', icon: Percent, words: 'gst gstin tax cgst sgst invoice fssai rate percent' },
  { to: R.settingsBill, label: 'Bill design and logo', page: 'Settings', icon: ReceiptText, module: 'orders', words: 'bill design logo franchise shop name address footer thank you print receipt invoice' },
  { to: R.settingsOrders, part: 'final-bill', label: 'Bill print and WhatsApp bill', page: 'Order & KOT', icon: MessageCircle, module: 'orders', words: 'final bill print auto automatic whatsapp send bill message' },
  { to: R.settingsOrders, part: 'kot', label: 'Kitchen ticket (KOT)', page: 'Order & KOT', icon: ChefHat, module: 'orders', words: 'kot kitchen ticket rasoi print accept cook' },
  { to: R.settingsOrders, part: 'customer-orders', label: 'Table QR and online orders', page: 'Order & KOT', icon: Globe, module: 'orders', words: 'online order table qr on off switch customer order band chalu' },
  { to: R.printer, label: 'Connect a printer', page: 'Settings', icon: Printer, module: 'orders', words: 'printer bluetooth usb paper size 2 inch 3 inch 58mm 80mm thermal connect auto print cut' },
  { to: R.settingsAlerts, part: 'sound', label: 'New order sound', page: 'Notifications', icon: Volume2, words: 'sound ring ringtone awaaz bell tone volume alarm new order mute' },
  { to: R.settingsAlerts, label: 'Order notifications', page: 'Settings', icon: Bell, words: 'notification alert push permission message' },
  { to: R.settingsShop, part: 'shop-open', label: 'Close the shop or pause orders', page: 'Shop open / closed', icon: Store, words: 'close closed open holiday chutti band dukan pause stop orders menu only' },
  { to: R.settingsShop, part: 'delivery', label: 'Delivery on or off', page: 'Shop open / closed', icon: Truck, words: 'delivery home delivery on off' },
  { to: R.profile, part: 'photos', label: 'Shop logo and photos', page: 'Shop profile', icon: Image, words: 'logo photo cover banner picture image dp' },
  { to: R.profile, part: 'contact', label: 'Shop hours, address and number', page: 'Shop profile', icon: Clock, words: 'hours time timing samay opening closing open close weekly off address phone number location map' },
  { to: R.subscription, label: 'Your plan and invoices', page: 'Settings', icon: CreditCard, words: 'plan billing subscription upgrade renew invoice price' },
]

/** Other words for whole pages, so a shop finds them by what they do. */
export const PAGE_WORDS: Record<string, string> = {
  [R.dashboard]: 'home sale today',
  [R.quickOrder]: 'new bill billing counter order table dine in pickup',
  [R.pos]: 'new bill billing counter',
  [R.orders]: 'order history old bills reprint cancel paid unpaid',
  [R.khata]: 'udhaar credit khata due baki',
  [R.cash]: 'money cash drawer galla day close expense',
  [R.reports]: 'sale report gst report download excel history',
  [R.listeePay]: 'online payment settlement money fee razorpay',
  [R.payouts]: 'bank account ifsc settlement payout transfer',
  [R.products]: 'menu dish item price photo size half full stock add product category',
  [R.combos]: 'combo offer meal deal free item',
  [R.rawStock]: 'raw stock inventory recipe ingredient samaan',
  [R.offers]: 'spin wheel prize discount free',
  [R.games]: 'game burger tower prize win ice cream cake',
  [R.rewards]: 'coupon code reward discount',
  [R.loyalty]: 'coins points loyalty',
  [R.growSales]: 'offer discount promotion happy hour buy one get one sale',
  [R.customerOffers]: 'customer won prize claim give offer code',
  [R.redeem]: 'redeem scan coupon code',
  [R.notify]: 'message push notification customers',
  [R.whatsapp]: 'whatsapp message balance recharge offer send',
  [R.qr]: 'qr code table standee sticker print link',
  [R.personalLink]: 'my link website url',
  [R.customers]: 'customer number phone list',
  [R.reviews]: 'review rating star reply',
  [R.staff]: 'staff waiter login code permission employee helper',
  [R.settings]: 'setting account delete',
  [R.bookings]: 'table booking reservation',
  [R.cakes]: 'custom cake bakery order',
  [R.analytics]: 'graph stats visit report',
  [R.aiAdvisor]: 'ai idea advice suggestion',
}

/** Every word typed starts a word of the text ("upi", "bill desi"). */
export function wordsMatch(text: string, query: string): boolean {
  const words = text.toLowerCase().split(/[^a-z0-9₹%]+/)
  const typed = query.toLowerCase().split(/[^a-z0-9₹%]+/).filter(Boolean)
  return typed.length > 0 && typed.every((t) => words.some((w) => w.startsWith(t)))
}

/** The settings a search finds, those named so first. */
export function findSettings(query: string, allowed: (s: OwnerSetting) => boolean): OwnerSetting[] {
  return OWNER_SETTINGS.filter((s) => wordsMatch(`${s.label} ${s.words}`, query) && allowed(s)).sort(
    (a, b) => Number(wordsMatch(b.label, query)) - Number(wordsMatch(a.label, query)),
  )
}

export const settingLink = (s: OwnerSetting) => (s.part ? `${s.to}#${s.part}` : s.to)
