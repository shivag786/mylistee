import { describe, expect, it } from 'vitest'
import { festivalOf } from './festivals'

describe('festivalOf', () => {
  it('has every picture for each festival the server can name', () => {
    for (const key of ['xmas', 'newyear', 'lohri', 'sankranti', 'republic', 'basant', 'valentine']) {
      const festival = festivalOf(key)
      expect(festival, key).not.toBeNull()
      expect(festival!.scene && festival!.string && festival!.wear.url && festival!.pin, key).toBeTruthy()
    }
  })

  it('keeps the everyday look on other days and for looks it does not know', () => {
    expect(festivalOf(null)).toBeNull()
    expect(festivalOf(undefined)).toBeNull()
    expect(festivalOf('diwali')).toBeNull()
    expect(festivalOf('toString')).toBeNull()
  })
})
