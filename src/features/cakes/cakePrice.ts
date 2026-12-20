import type { CakeDesign, CakeFulfilment, CakeSettings } from './cakeTypes'

export interface CakeChoice {
  flavour: string | null
  weight: number | null
  eggless: boolean
  style: string | null
  shape: string | null
  extras: Record<string, number>
  fulfilment: CakeFulfilment
}

export const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`
/** "500 g" under a kilo, "1.5 kg" from a kilo up. */
export const kg = (w: number) =>
  w > 0 && w < 1 ? `${Math.round(w * 1000)} g` : `${Number(w.toFixed(3))} kg`
/** "1.5 kg Chocolate", or for a quick order the shop has not filled in, its summary. */
export const cakeLine = (o: { weight?: number; flavour?: string; summary: string }) =>
  o.weight && o.flavour ? `${kg(o.weight)} ${o.flavour}` : o.summary
/** About 8–10 slices a kilo. */
export const serves = (w: number) => `${Math.max(2, Math.round(w * 8))}–${Math.max(3, Math.round(w * 10))} people`

/** "16:00-18:00" → "4–6 pm" */
export function slotLabel(slot: string): string {
  if (slot === '23:30-00:00') return 'Midnight'
  const [a, b] = slot.split('-')
  const f = (hm: string) => {
    const [h, m] = hm.split(':').map(Number)
    return { t: `${((h + 11) % 12) + 1}${m ? `:${String(m).padStart(2, '0')}` : ''}`, ap: h < 12 ? 'am' : 'pm' }
  }
  const x = f(a)
  const y = f(b)
  return x.ap === y.ap ? `${x.t}–${y.t} ${y.ap}` : `${x.t} ${x.ap}–${y.t} ${y.ap}`
}

/**
 * The same sum the server does (CakeOrderService::price), so the customer sees
 * the price change as they tap. The server's number is the one that counts.
 */
export function priceCake(s: CakeSettings, c: CakeChoice, design: CakeDesign | null) {
  const lines: { label: string; amount: number }[] = []
  const w = c.weight ?? 0
  const flavour = s.flavours.find((f) => f.name === c.flavour)
  if (flavour && w) lines.push({ label: `${flavour.name} · ${kg(w)}`, amount: flavour.price * w })
  if (c.eggless && s.egglessExtra > 0 && w) lines.push({ label: 'Eggless', amount: s.egglessExtra * w })
  const style = s.styles.find((x) => x.name === c.style)
  if (style && style.price > 0) lines.push({ label: style.name, amount: style.perKg ? style.price * w : style.price })
  const shape = s.shapes.find((x) => x.name === c.shape)
  if (shape && shape.price > 0) lines.push({ label: `${shape.name} shape`, amount: shape.price })
  if (design && design.extra > 0) lines.push({ label: `Design · ${design.name}`, amount: design.extra })
  for (const e of s.extras) {
    const q = c.extras[e.name] ?? 0
    if (q > 0) lines.push({ label: e.name + (q > 1 ? ` × ${q}` : ''), amount: e.price * q })
  }
  if (c.fulfilment === 'delivery' && s.deliveryFee > 0) lines.push({ label: 'Delivery', amount: s.deliveryFee })
  if (c.fulfilment === 'midnight' && s.midnightFee > 0) lines.push({ label: 'Midnight delivery', amount: s.midnightFee })
  const slow = !!style?.slow || shape?.name.toLowerCase() === 'two-tier'
  return {
    lines,
    total: Math.round(lines.reduce((n, l) => n + l.amount, 0)),
    leadHours: slow ? Math.max(s.slowLeadHours, s.leadHours) : s.leadHours,
  }
}

export function advanceFor(s: CakeSettings, total: number): number {
  return s.advanceMode === 'full' ? total : s.advanceMode === 'half' ? Math.ceil(total / 2) : 0
}
