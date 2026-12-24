import { PRINTABLE_MM, printPages, printSlips, type Line, type PaperWidth, type PrinterSettings } from '@/features/pos/printing'
import { inr, kg } from './cakePrice'
import type { CakeOrder } from './cakeTypes'

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)

/** The baker's job card, on the shop's own paper size: big type for what matters, a tick list of extras. */
export function jobCardHtml(orders: CakeOrder[], shop: string, paper: PaperWidth): string {
  const side = (paper - PRINTABLE_MM[paper]) / 2
  const card = (o: CakeOrder, i: number) => {
    const rows = [
      ['WEIGHT', o.weight ? kg(o.weight).toUpperCase() : o.people ? `FOR ${o.people} PEOPLE` : 'SEE PHOTO / NOTE'],
      ['FLAVOUR', (o.flavour ?? 'SEE PHOTO / NOTE').toUpperCase()],
      ['STYLE', (o.style ?? '—').toUpperCase()],
      ['SHAPE', (o.shape ?? '—').toUpperCase()],
      ['DESIGN', (o.design?.name ?? '—').toUpperCase()],
    ]
    return `<section class="card" style="page: p${i}">
  <div class="c">${esc(shop.toUpperCase())}<br><small>CAKE JOB CARD · printed ${new Date().toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</small></div>
  <hr class="d2">
  <div class="row"><b class="big">${esc(o.code)}</b>${o.eggless ? '<span class="tag">EGGLESS</span>' : ''}</div>
  <div class="due"><small>${o.fulfilment === 'pickup' ? 'PICKUP' : o.fulfilment === 'midnight' ? 'MIDNIGHT DELIVERY' : 'DELIVERY'}</small><br><b>${esc(o.when.toUpperCase())}</b></div>
  ${rows.map(([k, v]) => `<div class="row"><span>${k}</span><b>${esc(v)}</b></div>`).join('')}
  ${o.occasion ? `<div class="row"><span>FOR</span><b>${esc([o.occasion, o.forWhom, o.age ? `turning ${o.age}` : ''].filter(Boolean).join(' · ').toUpperCase())}</b></div>` : ''}
  <hr class="d1">
  ${o.message ? `<small>WRITE ON CAKE</small><div class="msg">${esc(o.message)}</div>` : ''}
  ${o.printPhotoUrl ? '<div><b>[ ] PHOTO PRINT — photo in app</b></div>' : ''}
  ${o.extras.length ? `<small>EXTRAS</small>${o.extras.map((e) => `<div>[ ] ${esc(e.name)}${e.qty > 1 ? ` × ${e.qty}` : ''}</div>`).join('')}` : ''}
  ${o.note ? `<small>NOTE FROM CUSTOMER</small><div class="note">${esc(o.note)}</div>` : ''}
  ${o.reaction === 'change' && o.changeNote ? `<small>CHANGE ASKED ON PHOTO</small><div class="note">${esc(o.changeNote)}</div>` : ''}
  ${o.photos.length ? `<small>${o.photos.length} reference photo${o.photos.length > 1 ? 's' : ''} in app → ${esc(o.code)}</small>` : ''}
  ${o.address ? `<small>ADDRESS</small><div>${esc(o.address)}</div>` : ''}
  <hr class="d1">
  <div class="row"><span>Customer</span><span>${esc(o.name)} · ${esc(o.phone ?? '')}</span></div>
  <div class="row"><span>Advance</span><span>${o.advanceStatus === 'paid' ? `${inr(o.advanceAmount)} PAID` : 'NONE'}</span></div>
  <div class="row big2"><span>COLLECT</span><b>${inr(o.balance)}</b></div>
  <hr class="d2">
  <div class="row"><small>Made by: ________</small><small>Checked: [ ]</small></div>
</section>`
  }
  return `<!doctype html><html><head><meta charset="utf-8"><title>Cake job cards</title>
<style>
@page { size: ${paper}mm 200mm; margin: 0 }
* { box-sizing: border-box }
body { width: ${paper}mm; background: #fff; font-family: 'Roboto Mono', ui-monospace, Menlo, monospace; color: #111; margin: 0 }
.card { width: ${paper}mm; padding: 3mm ${side}mm 6mm; break-after: page; overflow: hidden; overflow-wrap: anywhere; font-size: 12px; line-height: 1.35 }
.card:last-child { break-after: auto }
.c { text-align: center; font-weight: 700 } small { font-size: 10px; display: inline-block; margin-top: 4px }
hr.d2 { border: 0; border-top: 2px dashed #111 } hr.d1 { border: 0; border-top: 1px dashed #111 }
.row { display: flex; justify-content: space-between; gap: 8px } .row > :last-child { text-align: right; min-width: 0 } .big { font-size: 22px } .big2 { font-size: 15px; font-weight: 700 }
.tag { border: 2px solid #111; padding: 0 4px; font-weight: 700; align-self: center }
.due { background: #111; color: #fff; padding: 4px 6px; margin: 4px 0 } .due b { font-size: 16px }
.msg { font-size: 18px; font-weight: 700; border: 2px solid #111; padding: 5px; text-align: center; margin: 2px 0 4px }
.note { font-weight: 700 }
</style></head><body>${orders.map(card).join('')}</body></html>`
}

/** The same card as plain slip lines, for a printer that takes them straight. */
export function jobCardLines(o: CakeOrder, shop: string): Line[] {
  const lines: Line[] = [
    { kind: 'center', text: shop.toUpperCase(), bold: true },
    { kind: 'center', text: 'CAKE JOB CARD', bold: true },
    { kind: 'rule', solid: true },
    { kind: 'center', text: o.code, big: true, bold: true },
  ]
  if (o.eggless) lines.push({ kind: 'center', text: '*** EGGLESS ***', mid: true, bold: true })
  lines.push(
    { kind: 'center', text: o.fulfilment === 'pickup' ? 'PICKUP' : o.fulfilment === 'midnight' ? 'MIDNIGHT DELIVERY' : 'DELIVERY' },
    { kind: 'center', text: o.when.toUpperCase(), mid: true, bold: true },
    { kind: 'rule' },
    { kind: 'row', left: 'Weight', right: o.weight ? kg(o.weight).toUpperCase() : o.people ? `FOR ${o.people} PEOPLE` : 'SEE PHOTO / NOTE', bold: true },
    { kind: 'text', text: `Flavour: ${(o.flavour ?? 'see photo / note').toUpperCase()}`, bold: true },
  )
  if (o.style) lines.push({ kind: 'text', text: `Style: ${o.style.toUpperCase()}`, bold: true })
  if (o.shape) lines.push({ kind: 'text', text: `Shape: ${o.shape.toUpperCase()}`, bold: true })
  if (o.design) lines.push({ kind: 'text', text: `Design: ${o.design.name.toUpperCase()}`, bold: true })
  const forWhom = [o.occasion, o.forWhom, o.age ? `turning ${o.age}` : ''].filter(Boolean).join(' - ')
  if (forWhom) lines.push({ kind: 'text', text: `For: ${forWhom.toUpperCase()}` })
  if (o.message) lines.push({ kind: 'rule' }, { kind: 'text', text: 'WRITE ON CAKE' }, { kind: 'center', text: o.message, mid: true, bold: true })
  if (o.printPhotoUrl || o.extras.length) lines.push({ kind: 'rule' })
  if (o.printPhotoUrl) lines.push({ kind: 'text', text: '[ ] PHOTO PRINT - photo in app', bold: true })
  for (const e of o.extras) lines.push({ kind: 'text', text: `[ ] ${e.name}${e.qty > 1 ? ` x ${e.qty}` : ''}` })
  if (o.note) lines.push({ kind: 'rule' }, { kind: 'text', text: 'NOTE FROM CUSTOMER' }, { kind: 'text', text: o.note, bold: true })
  if (o.reaction === 'change' && o.changeNote) lines.push({ kind: 'text', text: 'CHANGE ASKED ON PHOTO' }, { kind: 'text', text: o.changeNote, bold: true })
  if (o.photos.length) lines.push({ kind: 'text', text: `${o.photos.length} reference photo${o.photos.length > 1 ? 's' : ''} in app: ${o.code}` })
  if (o.address) lines.push({ kind: 'rule' }, { kind: 'text', text: `Address: ${o.address}` })
  lines.push(
    { kind: 'rule' },
    { kind: 'text', text: ['Customer:', o.name, o.phone].filter(Boolean).join(' ') },
    { kind: 'row', left: 'Advance', right: o.advanceStatus === 'paid' ? `${inr(o.advanceAmount)} PAID` : 'NONE' },
    { kind: 'row', left: 'COLLECT', right: inr(o.balance), bold: true },
    { kind: 'rule', solid: true },
    { kind: 'text', text: 'Made by: ________  Checked: [ ]' },
  )
  return lines
}

/** Prints the cards on this device's printer. Throws with a message to show. */
export async function printJobCards(orders: CakeOrder[], shop: string, settings: PrinterSettings): Promise<void> {
  if (settings.mode === 'browser') printSlips(jobCardHtml(orders, shop, settings.paper), settings.paper)
  else await printPages(orders.map((o) => jobCardLines(o, shop)), settings)
}
