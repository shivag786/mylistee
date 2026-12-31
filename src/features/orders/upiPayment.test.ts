import { describe, expect, it } from 'vitest'
import type { Order } from '@/features/owner/orderTypes'
import { isUnpaid, unpaidLabel } from '@/features/owner/orderStage'
import type { PublicPaymentOptions } from '@/features/businesses/publicTypes'
import { defaultChoice, paymentChoices, splitPayment } from './paymentSplit'

const shop = (o: Partial<PublicPaymentOptions>): PublicPaymentOptions => ({ onlineAvailable: false, codAvailable: true, paymentMode: 'full', partialPercent: 50, feePercent: 0, ...o })
const order = (o: Partial<Order>) => ({ status: 'confirmed', total: 240, amountDue: 240, ...o }) as Order

describe('paying the shop’s own UPI', () => {
  it('offers paying now before paying later, and starts on it', () => {
    expect(paymentChoices(shop({ upiAvailable: true }))).toEqual(['upi', 'cod'])
    expect(paymentChoices(shop({ upiAvailable: true, onlineAvailable: true }))).toEqual(['online', 'upi', 'cod'])
    expect(paymentChoices(shop({ upiAvailable: true, codAvailable: false }))).toEqual(['upi'])
    expect(defaultChoice(shop({ upiAvailable: true }))).toBe('upi')
  })

  it('keeps cash for a shop, or an older API, without it', () => {
    expect(paymentChoices(undefined)).toEqual(['cod'])
    expect(defaultChoice(shop({}))).toBe('cod')
  })

  it('never charges it through Listee', () => {
    expect(splitPayment(240, 'upi', shop({ upiAvailable: true, onlineAvailable: true, feePercent: 3 }))).toEqual({ online: 0, fee: 0, atCounter: 240, chargedNow: 0 })
  })

  it('is unpaid until the shop says the money came', () => {
    expect(unpaidLabel(order({ upiState: 'waiting' }))).toBe('UPI, not confirmed')
    expect(isUnpaid(order({ upiState: 'waiting' }))).toBe(true)
    expect(unpaidLabel(order({ upiState: 'missing' }))).toBe('UPI not received')
    expect(isUnpaid(order({ upiState: 'received', upiPaid: 240, amountDue: 0 }))).toBe(false)
    expect(unpaidLabel(order({ upiState: 'received', upiPaid: 200, amountDue: 40 }))).toBe('Part paid by UPI')
  })
})
