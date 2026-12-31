import { describe, expect, it } from 'vitest'
import { findSettings, settingLink } from './ownerSearch'

const first = (q: string) => {
  const found = findSettings(q, () => true)[0]
  return found && settingLink(found)
}

describe('search in the vendor panel', () => {
  it.each([
    ['upi', '/business/gst#upi'],
    ['UPI QR', '/business/gst#upi'],
    ['sound', '/business/settings/notifications#sound'],
    ['logo', '/business/settings/bill'],
    ['kot', '/business/settings/orders#kot'],
    ['delivery', '/business/settings/shop#delivery'],
  ])('%s opens its exact place', (typed, link) => expect(first(typed)).toBe(link))

  it('finds nothing for an empty or unknown word, and leaves out what is not allowed', () => {
    expect(first('')).toBeUndefined()
    expect(first('zzz')).toBeUndefined()
    expect(findSettings('upi', () => false)).toEqual([])
  })
})
