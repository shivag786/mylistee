import { expect, it, vi } from 'vitest'
import { apiClient } from '@/services/apiClient'
import { comboService } from './comboService'

it('sends the size of each dish in a combo', async () => {
  const post = vi.spyOn(apiClient, 'post').mockResolvedValue({})
  await comboService.create({
    name: null,
    combo_price: 190,
    items: [{ product_id: 'momos', variant: 'full', quantity: 1 }, { product_id: 'tea', variant: null, quantity: 2 }],
  })
  const form = post.mock.calls[0][1] as FormData
  expect(form.get('items[0][variant]')).toBe('full')
  expect(form.has('items[1][variant]')).toBe(false)
  expect(form.get('items[1][quantity]')).toBe('2')
})
