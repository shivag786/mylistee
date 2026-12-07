/**
 * Raw stock API: what the kitchen buys (rice, paneer, oil), what one plate of
 * each dish uses, purchases, wastage, counts and the food-cost report. Orders
 * take raw stock on their own once a dish has a recipe.
 */
import { apiClient } from '@/services/apiClient'

export type RawUnit = 'kg' | 'g' | 'l' | 'ml' | 'pcs' | 'pack'

export const RAW_UNITS: RawUnit[] = ['kg', 'g', 'l', 'ml', 'pcs', 'pack']

export const UNIT_NAMES: Record<RawUnit, string> = {
  kg: 'kg',
  g: 'gram',
  l: 'litre',
  ml: 'ml',
  pcs: 'pieces',
  pack: 'packets',
}

export interface RawMaterial {
  id: string
  name: string
  unit: RawUnit
  /** Units it can be entered in: kg ↔ g, l ↔ ml. */
  units: RawUnit[]
  stock: number
  lowStockAt: number | null
  isLow: boolean
  costPerUnit: number | null
  stockValue: number | null
  dailyUse: number
  daysLeft: number | null
  usedIn: number
  isActive: boolean
}

export interface RawStockList {
  materials: RawMaterial[]
  summary: { count: number; low: number; stockValue: number }
  units: RawUnit[]
}

export type MovementType = 'opening' | 'purchase' | 'wastage' | 'adjust' | 'sale' | 'return'

export interface RawMovement {
  id: string
  type: MovementType
  /** Signed: what it did to the stock, in the item's unit. */
  quantity: number
  balanceAfter: number
  amount: number | null
  supplier: string | null
  note: string | null
  orderToken: string | null
  by: string | null
  at: string | null
  canUndo: boolean
  unit: RawUnit
}

export interface MaterialInput {
  name?: string
  unit?: RawUnit
  lowStockAt?: number | null
  costPerUnit?: number | null
  openingStock?: number | null
  openingUnit?: RawUnit
  isActive?: boolean
}

export type EntryType = 'purchase' | 'wastage' | 'count'

export interface EntryInput {
  type: EntryType
  quantity: number
  unit?: RawUnit
  amount?: number | null
  supplier?: string | null
  note?: string | null
}

export interface PurchaseInput {
  supplier?: string | null
  note?: string | null
  items: { materialId: string; quantity: number; unit?: RawUnit; amount?: number | null }[]
}

export interface RecipeDish {
  id: string
  name: string
  category: string | null
  price: number
  /** Raw items in the dish's own recipe. */
  items: number
  sizes: number
  sizesWithRecipe: number
  cost: number | null
  costPercent: number | null
}

export interface RecipeLine {
  materialId: string
  name: string
  unit: RawUnit
  units: RawUnit[]
  quantity: number
  cost: number | null
}

export interface RecipeBlock {
  /** Null: the dish's own recipe, used for every size without one. */
  variantId: string | null
  label: string
  price: number
  lines: RecipeLine[]
  cost: number | null
  costPercent: number | null
}

export interface DishRecipe {
  product: { id: string; name: string; price: number }
  recipe: RecipeBlock
  sizes: RecipeBlock[]
}

export interface RecipeInput {
  variantId: string | null
  lines: { materialId: string; quantity: number; unit: RawUnit }[]
}

export type ReportPeriod = 'today' | 'yesterday' | '7d' | '30d' | 'month'

export interface RawReportRow {
  id: string
  name: string
  unit: RawUnit
  purchased: number
  purchaseAmount: number
  used: number
  wasted: number
  adjusted: number
  usedCost: number | null
  wastedCost: number | null
  stock: number
}

export interface RawReport {
  period: ReportPeriod
  from: string
  to: string
  rows: RawReportRow[]
  totals: {
    purchased: number
    usedCost: number
    wastedCost: number
    /** Sales before GST. */
    sales: number
    foodCostPercent: number | null
  }
}

const base = 'business/raw-materials'

export const rawStockService = {
  list: (): Promise<RawStockList> => apiClient.get<RawStockList>(base),

  create: (input: MaterialInput): Promise<RawMaterial> => apiClient.post<RawMaterial>(base, input),

  update: (id: string, input: MaterialInput): Promise<RawMaterial> =>
    apiClient.put<RawMaterial>(`${base}/${id}`, input),

  remove: (id: string): Promise<null> => apiClient.delete<null>(`${base}/${id}`),

  movements: (id: string): Promise<{ material: RawMaterial; movements: RawMovement[] }> =>
    apiClient.get(`${base}/${id}/movements`),

  addEntry: (id: string, input: EntryInput): Promise<{ material: RawMaterial; movement: RawMovement | null }> =>
    apiClient.post(`${base}/${id}/movements`, input),

  undo: (movementId: string): Promise<{ material: RawMaterial }> =>
    apiClient.delete(`${base}/movements/${movementId}`),

  purchase: (input: PurchaseInput): Promise<{ materials: RawMaterial[]; total: number }> =>
    apiClient.post(`${base}/purchases`, input),

  report: (period: ReportPeriod): Promise<RawReport> =>
    apiClient.get<RawReport>(`${base}/report`, { query: { period } }),

  recipes: (): Promise<RecipeDish[]> => apiClient.get<RecipeDish[]>(`${base}/recipes`),

  recipe: (productId: string): Promise<DishRecipe> => apiClient.get<DishRecipe>(`${base}/recipes/${productId}`),

  saveRecipe: (productId: string, input: RecipeInput): Promise<DishRecipe> =>
    apiClient.put<DishRecipe>(`${base}/recipes/${productId}`, input),
}

/* ------------------------------------------------------------------ units -- */

/** How many of the family's smallest unit one unit is (kg ↔ g, l ↔ ml). */
const FACTOR: Record<RawUnit, number> = { kg: 1000, g: 1, l: 1000, ml: 1, pcs: 1, pack: 1 }

/** [qty] given in [from], as [to] (same family). */
export function convertQty(qty: number, from: RawUnit, to: RawUnit): number {
  return (qty * FACTOR[from]) / FACTOR[to]
}

/** The small unit people use for one plate: grams for kg, ml for litres. */
export function plateUnit(unit: RawUnit): RawUnit {
  if (unit === 'kg') return 'g'
  if (unit === 'l') return 'ml'
  return unit
}

/** 1.5 → "1.5", 2 → "2", 0.125 → "0.125". */
export function trimNumber(v: number): string {
  const s = v.toFixed(3)
  return s.includes('.') ? s.replace(/\.?0+$/, '') : s
}

/** "1.5 kg", "250 g" (under 1 kg), "12 pcs". */
export function qtyText(q: number, unit: RawUnit): string {
  if ((unit === 'kg' || unit === 'l') && q !== 0 && Math.abs(q) < 1) {
    return `${trimNumber(q * 1000)} ${unit === 'kg' ? 'g' : 'ml'}`
  }
  return `${trimNumber(q)} ${unit}`
}

/** One history line, in words. */
export function movementTitle(m: RawMovement): string {
  const amount = qtyText(Math.abs(m.quantity), m.unit)
  switch (m.type) {
    case 'purchase':
      return `Bought ${amount}${m.supplier ? ` from ${m.supplier}` : ''}`
    case 'opening':
      return `Opening stock ${amount}`
    case 'sale':
      return m.orderToken ? `Order #${m.orderToken} used ${amount}` : `Used ${amount}`
    case 'return':
      return m.orderToken ? `Order #${m.orderToken} gave back ${amount}` : `Given back ${amount}`
    case 'wastage':
      return `Wasted ${amount}`
    case 'adjust':
      return `Count: ${m.quantity > 0 ? 'found' : 'missing'} ${amount}`
  }
}
