import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Order } from '@/features/owner/orderTypes'
import type { CakeOrder } from '@/features/cakes/cakeTypes'
import { jobCardLines } from '@/features/cakes/jobCard'
import { billLine, STANDARD_LINES } from './billDesign'
import { needsDrawing, wrapWords } from './rasterText'
import { billLines, escPos, kotAddedLines, kotLines, paperFromName, pickReceiptPrinter, printPages, DEFAULT_PRINTER, widthCheckBytes } from './printing'

const order = {
  id: 'o1',
  token: 'A17',
  serial: 23,
  status: 'confirmed',
  serviceType: 'pickup',
  serviceLabel: 'Pickup',
  paymentMethod: null,
  paymentLabel: null,
  tableLabel: null,
  serviceAddress: null,
  subtotal: 210,
  coinsUsed: 0,
  coinDiscount: 0,
  deliveryFee: 0,
  total: 210,
  onlineAmount: 105,
  paidOnline: true,
  amountDue: 105,
  coinsEarned: 0,
  note: null,
  items: [
    { name: 'Steam momos (full plate with extra chutney)', itemType: 'product', unitPrice: 60, quantity: 2, lineTotal: 120 },
    { name: 'Fried momos', itemType: 'product', unitPrice: 90, quantity: 1, lineTotal: 90, addons: ['Mayo'] },
  ],
  readyBy: '2026-12-15T10:27:00Z',
  prepMinutes: 15,
  kitchenChanges: [{ name: 'Cold coffee', quantity: 2 }],
  placedAt: '2026-12-15T10:12:00Z',
  confirmedAt: null,
  paidAt: null,
  completedAt: null,
  createdAt: null,
} as unknown as Order

describe('receipts', () => {
  it('bills as an invoice: item table, advance and what is due', () => {
    const lines = billLines(order, { name: 'Tibet Momos', phone: '9800000000' }, 'Thanks')
    const items = lines.filter((l) => l.kind === 'item')
    expect(items[0]).toMatchObject({ head: true, name: 'Item' })
    expect(items[1]).toMatchObject({ qty: '2', rate: '60', amount: '120.00' })
    const rows = lines.flatMap((l) => (l.kind === 'row' ? [`${l.left}|${l.right}`] : []))
    expect(rows).toContain('Listee Pay (advance)|105.00')
    expect(rows).toContain('Due at counter|105.00')
  })

  it("prints the shop's own layout: its order, words, side and size", () => {
    const logo = { w: 8, h: 2, bits: btoa('\xff\x81') }
    const design = {
      logo,
      lines: [
        billLine('logo'),
        billLine('name', { t: 'Perfect Snacks', z: 3 }),
        billLine('second', { t: 'Franchise by Food of India' }),
        billLine('wifi'),
        ...['info', 'items', 'rule', 'rule'].map((k) => billLine(k as 'info')),
        billLine('phone', { a: 'R' }),
        billLine('gst'),
      ],
    }
    const shop = { name: 'Tibet Momos', phone: '9800000000', design }
    const billed = { ...order, taxInvoice: true, gstin: '07ABCDE1234F1Z5' } as unknown as Order
    const lines = billLines(billed, shop, 'Thanks')
    const words = lines.flatMap((l) => ('text' in l && l.text ? [l.text] : []))
    expect(lines[0].kind).toBe('logo')
    expect(words.slice(0, 2)).toEqual(['Perfect Snacks', 'Franchise by Food of India'])
    expect(words.indexOf('Ph: 9800000000')).toBeGreaterThan(2)
    expect(words.join()).not.toMatch(/wi-?fi/i)
    expect(lines.find((l) => 'text' in l && l.text === 'Ph: 9800000000')).toMatchObject({ align: 'R' })
    // An empty line prints nothing, and two dividing lines in a row print as one.
    expect(lines.some((l, i) => l.kind === 'rule' && lines[i + 1]?.kind === 'rule' && !('bold' in l))).toBe(false)
    // The logo goes to the printer as a picture (GS v 0), on both papers.
    for (const paper of [58, 80] as const) {
      const bytes = Array.from(escPos([lines], paper)).join()
      expect(bytes).toContain('29,118,48')
    }
  })

  it("prints the shop's saved details on a bill without GST, in its own layout only", () => {
    const shop = { name: 'Tibet Momos', details: { fssai: '12345678901234', footer: 'Come again' } }
    const words = (design: typeof shop & { design?: { lines: typeof STANDARD_LINES; logo: null } }) => billLines(order, design, 'Thanks').flatMap((l) => ('text' in l ? [l.text] : []))
    expect(words({ ...shop, design: { lines: STANDARD_LINES, logo: null } })).toEqual(expect.arrayContaining(['FSSAI: 12345678901234', 'Come again']))
    expect(words(shop)).toContain('Thanks')
    expect(words(shop).join()).not.toContain('FSSAI')
  })

  it('prints the same bill as before for a shop with an untouched layout', () => {
    const shop = { name: 'Tibet Momos', phone: '9800000000' }
    const untouched = billLines(order, { ...shop, design: { lines: STANDARD_LINES, logo: null } }, 'Thanks')
    for (const paper of [58, 80] as const) expect(escPos([untouched], paper)).toEqual(escPos([billLines(order, shop, 'Thanks')], paper))
  })

  it('puts the ready-by time on the KOT and prints only what was added', () => {
    expect(kotLines(order).some((l) => l.kind === 'center' && l.text.startsWith('READY BY') && l.text.includes('(15 min)'))).toBe(true)
    const added = kotAddedLines(order)
    expect(added.some((l) => l.kind === 'text' && l.text === '+ 2 x Cold coffee')).toBe(true)
    expect(added.some((l) => l.kind === 'text' && l.text.includes('Momos'))).toBe(false)
  })

  it('reads the paper size from the printer name, and never guesses', () => {
    for (const n of ['XP-80C', 'POS-80', 'RPP80', 'POS80mm', 'TM-T82', 'TM-m30']) expect(paperFromName(n)).toBe(80)
    for (const n of ['XP-58', 'POS-58mm', 'POS-57', 'MPT-II', 'MTP-2', '2inch printer']) expect(paperFromName(n)).toBe(58)
    for (const n of ['BlueTooth Printer', 'MPT_80A3', 'P5801', 'XP-58/80', '', null]) expect(paperFromName(n)).toBeNull()
  })

  it('prints a paper check line exactly as wide as 3 inch paper', () => {
    const line = new TextDecoder().decode(widthCheckBytes()).split('\n').find((l) => l.startsWith('START-'))
    expect(line).toHaveLength(48)
    expect(line?.endsWith('END')).toBe(true)
  })

  it('finds the receipt printer among the computer’s printers', () => {
    const p = (name: string, paperMm: number | null, more = {}) => ({ name, paperMm, isDefault: false, problem: null, ...more })
    const canon = p('Canon G3070 series', 210, { isDefault: true })
    expect(pickReceiptPrinter([canon])).toBeNull()
    expect(pickReceiptPrinter([canon, p('XP-80C', 210)])).toEqual({ name: 'XP-80C', paper: 80 })
    expect(pickReceiptPrinter([canon, p('Receipt', 58)])).toEqual({ name: 'Receipt', paper: 58 })
    expect(pickReceiptPrinter([p('POS-58', 58, { problem: 'It is off.' }), p('Counter', 80)])).toEqual({ name: 'Counter', paper: 80 })
  })

  it('breaks long names at spaces and keeps the indent', () => {
    expect(wrapWords('Veg Hakka Noodles', (s) => s.length <= 10)).toEqual(['Veg Hakka', 'Noodles'])
    expect(wrapWords('   + Mayo dip', (s) => s.length <= 10)).toEqual(['   + Mayo', 'dip'])
    expect(wrapWords('ABCDEFGHIJKL', (s) => s.length <= 5)).toEqual(['ABCDE', 'FGHIJ', 'KL'])
  })

  it('draws Hindi, not signs and emoji', () => {
    expect(needsDrawing('पनीर टिक्का')).toBe(true)
    expect(needsDrawing('Thank you 🙏 ₹50 · ok')).toBe(false)
  })

  it('writes the cake job card with what the baker needs', () => {
    const cake = { code: 'CK-12', weight: 1.5, flavour: 'Chocolate', eggless: true, fulfilment: 'pickup', when: 'Today 6 PM', extras: [{ name: 'Candles', price: 20, qty: 2 }], photos: [], name: 'Rahul', message: 'Happy Birthday', advanceStatus: 'paid', advanceAmount: 200, balance: 700 }
    const text = new TextDecoder().decode(escPos([jobCardLines(cake as unknown as CakeOrder, 'Mansi Cafe')], 80))
    for (const part of ['CK-12', '*** EGGLESS ***', 'TODAY 6 PM', '1.5 KG', 'Flavour: CHOCOLATE', '[ ] Candles x 2', 'Happy Birthday', 'Rs700']) expect(text).toContain(part)
  })

  describe('usb', () => {
    afterEach(() => vi.unstubAllGlobals())
    const usb = { ...DEFAULT_PRINTER, mode: 'usb' as const, paper: 80 as const, usbName: 'XP 80' }

    it('sends the slip to Listee Print, never the print window', async () => {
      const post = vi.fn().mockResolvedValue({ ok: true })
      vi.stubGlobal('fetch', post)
      await printPages([kotLines(order)], usb)
      expect(post).toHaveBeenCalledWith('http://127.0.0.1:18632/print?printer=XP%2080', expect.objectContaining({ method: 'POST' }))
    })

    it('says why it did not print', async () => {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, json: async () => ({ error: 'It is off or unplugged.' }) }))
      await expect(printPages([kotLines(order)], usb)).rejects.toThrow('It is off or unplugged.')
      vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
      await expect(printPages([kotLines(order)], usb)).rejects.toThrow('not running')
      await expect(printPages([kotLines(order)], { ...usb, usbName: null })).rejects.toThrow('Pick your printer')
    })
  })

  it('never prints a thermal line wider than the paper', () => {
    for (const paper of [58, 80] as const) {
      const cols = paper === 80 ? 48 : 32
      const text = new TextDecoder().decode(escPos([billLines(order, { name: 'Tibet Momos' }, 'Thanks')], paper))
      const printable = text.replace(/\x1b@|\x1b[Ead][\s\S]|\x1d![\s\S]|\x1dV[\s\S][\s\S]/g, "").split("\n")
      // A little empty paper at both sides.
      for (const line of printable) {
        expect(line.length).toBeLessThan(cols)
        if (line.startsWith(' ')) expect(line.trimEnd().length).toBeLessThan(cols)
      }
      expect(printable.find((l) => l.includes('TOTAL'))).toMatch(/^ +TOTAL/)
    }
  })
})
