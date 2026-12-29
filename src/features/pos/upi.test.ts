import { describe, expect, it } from 'vitest'
import QRCode from 'qrcode'
import type { Order } from '@/features/owner/orderTypes'
import { billLines, escPos } from './printing'
import { UPI_ID_PATTERN, qrModules, upiPayLink, type UpiPayee } from './upi'

const payee: UpiPayee = { vpa: 'sharma.dhaba@okaxis', name: 'Sharma Dhaba', withAmount: true }

function order(extra: Partial<Order> = {}): Order {
  return {
    id: 'o1', token: '17', status: 'confirmed', serviceType: 'pickup', serviceLabel: 'Pickup', paymentMethod: null,
    paymentLabel: null, tableLabel: null, serviceAddress: null, subtotal: 450, coinsUsed: 0, coinDiscount: 0,
    deliveryFee: 0, total: 472, amountDue: 472, coinsEarned: 0, note: null, placedAt: null, confirmedAt: null, paidAt: null,
    completedAt: null, createdAt: null,
    items: [{ name: 'Paneer Tikka', itemType: 'product', unitPrice: 225, quantity: 2, lineTotal: 450 }],
    ...extra,
  } as Order
}

/** The first GS v 0 raster image in the bytes. */
function raster(bytes: Uint8Array): { w: number; h: number; data: Uint8Array } | null {
  for (let i = 0; i + 8 < bytes.length; i++) {
    if (bytes[i] === 0x1d && bytes[i + 1] === 0x76 && bytes[i + 2] === 0x30 && bytes[i + 3] === 0) {
      const w = bytes[i + 4] | (bytes[i + 5] << 8)
      const h = bytes[i + 6] | (bytes[i + 7] << 8)
      return { w, h, data: bytes.slice(i + 8, i + 8 + w * h) }
    }
  }
  return null
}

describe('UPI QR on bills', () => {
  it('builds the same link as the app', () => {
    expect(upiPayLink(payee, 472, 'Bill PT/2627/0001')).toBe(
      'upi://pay?pa=sharma.dhaba@okaxis&pn=Sharma%20Dhaba&am=472.00&cu=INR&tn=Bill%20PT%202627%200001',
    )
    expect(upiPayLink({ ...payee, withAmount: false }, 472)).toBe('upi://pay?pa=sharma.dhaba@okaxis&pn=Sharma%20Dhaba&cu=INR')
    expect(UPI_ID_PATTERN.test('9876543210@ybl')).toBe(true)
    expect(UPI_ID_PATTERN.test('shop name@okaxis')).toBe(false)
  })

  it('prints a raster QR that reads back as the link, only on unpaid bills', () => {
    const link = upiPayLink(payee, 472, 'Bill 17')
    const lines = billLines(order(), { name: 'Sharma Dhaba', upi: payee }, '')
    expect(lines).toContainEqual(expect.objectContaining({ kind: 'qr', data: link }))

    for (const paper of [58, 80] as const) {
      const img = raster(escPos([lines], paper))
      expect(img).not.toBeNull()
      const { w, h, data } = img!
      expect(w).toBe(paper === 80 ? 72 : 48)
      const dot = (x: number, y: number) => (data[y * w + (x >> 3)] & (0x80 >> (x & 7))) !== 0
      let top = -1
      let left = -1
      for (let y = 0; y < h && top < 0; y++) {
        for (let x = 0; x < w * 8; x++) {
          if (dot(x, y)) {
            top = y
            left = x
            break
          }
        }
      }
      let run = 0
      while (dot(left + run, top)) run++
      const scale = run / 7
      const m = qrModules(link)
      expect(m.length).toBe(QRCode.create(link, { errorCorrectionLevel: 'M' }).modules.size)
      m.forEach((row, r) =>
        row.forEach((dark, c) => expect(dot(left + c * scale + Math.floor(scale / 2), top + r * scale + Math.floor(scale / 2))).toBe(dark)),
      )
    }

    const paid = billLines(order({ status: 'paid', paymentLabel: 'UPI' }), { name: 'x', upi: payee }, '')
    expect(paid.some((l) => l.kind === 'qr')).toBe(false)
    expect(billLines(order({ amountDue: 0 }), { name: 'x', upi: payee }, '').some((l) => l.kind === 'qr')).toBe(false)
    expect(billLines(order(), { name: 'x' }, '').some((l) => l.kind === 'qr')).toBe(false)
  })
})
