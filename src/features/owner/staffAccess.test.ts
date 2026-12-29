import { describe, expect, it } from 'vitest'
import { ROUTES } from '@/constants/routes'
import { canDo, canOpen, staffHome } from './staffAccess'

const staff = (...permissions: string[]) => ({ role: 'staff' as const, staff: { id: 's', role: 'waiter', permissions, maxDiscountPercent: null, phone: null } })
const R = ROUTES.owner

describe('staff access', () => {
  it('leaves the owner alone', () => {
    const owner = { role: 'business_owner' as const }
    expect(canOpen(owner, R.settings)).toBe(true)
    expect(canDo(owner, 'discount')).toBe(true)
  })

  it('opens only the pages the owner ticked', () => {
    const waiter = staff('take_orders')
    expect(canOpen(waiter, R.quickOrder)).toBe(true)
    expect(canOpen(waiter, R.orders)).toBe(true)
    expect(canOpen(waiter, R.cash)).toBe(false)
    expect(canOpen(waiter, R.products)).toBe(false)
  })

  it('never opens owner pages, whatever is ticked', () => {
    const manager = staff('take_orders', 'settle_bills', 'menu', 'cash', 'reports', 'staff', 'marketing', 'alerts')
    for (const page of [R.settings, R.settingsOrders, R.settingsBill, R.staff, R.subscription, R.payouts, R.profile, R.listeePay, R.tables, '/business/new-page']) {
      expect(canOpen(manager, page)).toBe(false)
    }
  })

  it('starts billing staff on the bill, others on the summary', () => {
    expect(staffHome(staff('take_orders'))).toBe(R.quickOrder)
    expect(staffHome(staff('inventory'))).toBe(R.dashboard)
  })
})
