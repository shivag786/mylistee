import { describe, expect, it } from 'vitest'
import { pickupLane } from './orderStage'
import type { Order } from './orderTypes'

const order = (o: Partial<Order>) => ({ status: 'confirmed', kitchenStatus: null, ...o }) as Order

describe('pickupLane', () => {
  it('puts an order to accept under New', () => {
    expect(pickupLane(order({ status: 'placed' }))).toBe('new')
  })

  it('keeps food being made under Making, paid or not', () => {
    expect(pickupLane(order({ kitchenStatus: 'queued' }))).toBe('making')
    expect(pickupLane(order({ status: 'paid', kitchenStatus: 'preparing' }))).toBe('making')
  })

  it('moves food the kitchen marked ready to Ready', () => {
    expect(pickupLane(order({ kitchenStatus: 'ready' }))).toBe('ready')
    expect(pickupLane(order({ status: 'paid', kitchenStatus: 'ready' }))).toBe('ready')
  })

  it('treats a paid order with no kitchen step as ready to hand over', () => {
    expect(pickupLane(order({ status: 'paid' }))).toBe('ready')
    expect(pickupLane(order({ status: 'confirmed' }))).toBe('making')
  })

  it('takes handed-over and cancelled orders off the board', () => {
    expect(pickupLane(order({ status: 'completed', kitchenStatus: 'ready' }))).toBeNull()
    expect(pickupLane(order({ status: 'cancelled' }))).toBeNull()
  })
})
