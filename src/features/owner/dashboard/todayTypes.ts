/** GET business/dashboard/today — the web dashboard's business day. Parts are
 * missing for staff who aren't allowed to see them. */

export interface TodayBill {
  id: string
  token: string
  serial: number | null
  status: 'placed' | 'confirmed' | 'paid' | 'completed' | 'cancelled' | string
  at: string | null
  service: string
  table: string | null
  source: 'counter' | 'table_qr' | 'link' | 'app'
  customer: string | null
  by: string | null
  items: number
  total: number
  payment: string | null
  merged: boolean
}

export interface PaymentRow {
  method: 'cash' | 'upi' | 'card' | 'credit' | 'online' | 'app' | string
  label: string
  orders: number
  amount: number
}

export interface StaffToday {
  id: string
  name: string
  role: string
  status: string
  checkIn: string | null
  checkOut: string | null
  lateMinutes: number
}

export interface TodayData {
  date: string
  at: string
  live: {
    waiting: number
    openBills: number
    openAmount: number
    kitchen: { queued: number; preparing: number; ready: number } | null
  }
  bills: { total: number; paid: number; open: number; cancelled: number; list: TodayBill[] }
  tables: {
    total: number
    busy: number
    free: number
    bookings: number
    guests: number
    next: { name: string; guests: number; at: string } | null
  } | null
  menu: { items: number; hidden: number; soldOut: number; soldOutNames: string[] }
  money?: {
    sales?: number
    orders?: number
    averageBill?: number
    discounts?: number
    tax?: number
    lastWeek?: { orders: number; total: number }
    payments: PaymentRow[]
    services?: { label: string; orders: number; amount: number }[]
    sources?: { counter: { orders: number; amount: number }; app: { orders: number; amount: number } }
    hourly?: { hour: number; orders: number; amount: number }[]
    topItems?: { name: string; quantity: number; amount: number }[]
    byStaff?: { name: string; isOwner: boolean; taken: number; takenAmount: number; collected: number; collectedAmount: number; cash: number; discount: number; cancelled: number }[]
    cancelled?: { orders: number; amount: number }
    cash: { opening: number; sales: number; in: number; out: number; expected: number }
    closed?: boolean
  }
  week?: { date: string; amount: number }[]
  staff?: {
    total: number
    onDuty: number
    present: number
    late: number
    notIn: number
    yet: number
    leave: number
    people: StaffToday[]
  }
  stock?: {
    materials: number
    low: number
    out: number
    list: { id: string; name: string; unit: string; qty: number; lowAt: number }[]
  } | null
  khata?: { totalDue: number; people: number; top: { phone: string; name: string | null; balance: number }[] }
  customers?: {
    newToday: number
    followers: number
    visitsToday: number
    reviewsToday: number
    rating: number
    reviews: number
    latestReview: { name: string | null; rating: number; comment: string | null; at: string | null } | null
  }
  alerts?: { unread: number; latest: { title: string; severity: string; at: string | null }[] }
}
