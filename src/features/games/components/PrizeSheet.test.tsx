import { useState } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import type { GameDish, PrizeDraft } from '../types'
import { PrizeSheet } from './PrizeSheet'

const dish = (productId: string, name: string, price: number): GameDish => ({
  productId, name, category: null, imageUrl: null, mrp: null, price,
})
const menu = [dish('a', 'Momo', 100), dish('b', 'Tea', 50)]

function Host({ start = null, onAdd }: { start?: PrizeDraft | null; onAdd: (p: PrizeDraft) => void }) {
  const [turned, setTurned] = useState(false)
  return (
    <PrizeSheet
      kind="combo" at={null} place="At 10 layers" start={start} menu={menu} comboItems={{ min: 2, max: 5 }}
      turned={turned} onTurn={setTurned} onClose={vi.fn()} onAdd={onAdd}
    />
  )
}
const current = () => document.querySelector('[aria-current=step]')?.textContent

it('asks for the dishes first, then for the price, without opening the keyboard', async () => {
  const onAdd = vi.fn()
  render(<Host onAdd={onAdd} />)
  expect(current()).toBe('1. Choose')
  expect(document.activeElement).toBe(screen.getByRole('dialog'))

  await userEvent.click(screen.getByRole('button', { name: /Momo/ }))
  expect(screen.getByRole('button', { name: 'Next' }).hasAttribute('disabled')).toBe(true)
  await userEvent.click(screen.getByRole('button', { name: /Tea/ }))
  await userEvent.click(screen.getByRole('button', { name: 'Next' }))
  expect(current()).toBe('2. Set price')

  await userEvent.click(screen.getByRole('button', { name: 'Add this prize' }))
  expect(onAdd.mock.calls[0][0]).toMatchObject({ kind: 'combo', price: 120 })
})

it('opens a prize to change on its price', () => {
  const start = { kind: 'combo', items: menu.map((d) => ({ productId: d.productId, quantity: 1 })), price: 99, at: null, from: null, to: null, perDay: null } as PrizeDraft
  render(<Host start={start} onAdd={vi.fn()} />)
  expect(current()).toBe('2. Set price')
})
