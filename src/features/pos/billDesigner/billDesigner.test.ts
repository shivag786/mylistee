import { describe, expect, it } from 'vitest'
import { STANDARD_LINES } from '../billDesign'
import { fillLayout, KINDS, LAYOUTS, placeFor } from './billKinds'
import { arrangeShown, type EditorLine } from './useBillEditor'
import { placeAt } from './useLineDrag'

const line = (k: EditorLine['k'], id: string = k): EditorLine => ({ id, k, t: null, z: 1, b: false, a: 'C' })
const REQUIRED = ['name', 'legal', 'gst', 'fssai', 'title', 'info', 'items']

describe('moving lines on the bill', () => {
  const heights = new Map([['a', 20], ['b', 200], ['c', 20], ['d', 10]])

  it('passes as many lines as the pointer does, past the middle of each', () => {
    expect(placeAt(['a', 'b', 'c', 'd'], heights, 'd', 5)).toEqual(['d', 'a', 'b', 'c'])
    expect(placeAt(['a', 'b', 'c', 'd'], heights, 'a', 248)).toEqual(['b', 'c', 'd', 'a'])
    expect(placeAt(['a', 'b', 'c', 'd'], heights, 'a', 100)).toEqual(['a', 'b', 'c', 'd'])
  })

  it('stays put once moved, however tall the line it passed', () => {
    const once = placeAt(['a', 'b', 'c'], heights, 'a', 125)
    expect(once).toEqual(['b', 'a', 'c'])
    expect(placeAt(once, heights, 'a', 125)).toBe(once)
  })

  it('keeps lines that print nothing now next to the one they followed', () => {
    const all = [line('name'), line('gst'), line('title'), line('rule'), line('items')]
    const shown = [line('items'), line('name'), line('rule')]
    expect(arrangeShown(all, shown).map((l) => l.k)).toEqual(['items', 'name', 'gst', 'title', 'rule'])
  })
})

describe('ready layouts', () => {
  it('always hold what a bill needs, once', () => {
    for (const { lines } of LAYOUTS) {
      const kinds = lines.map((l) => l.k)
      for (const k of REQUIRED) expect(kinds.filter((x) => x === k)).toHaveLength(1)
      for (const k of kinds.filter((x) => !KINDS[x].many)) expect(kinds.filter((x) => x === k)).toHaveLength(1)
    }
    expect(REQUIRED.every((k) => KINDS[k as keyof typeof KINDS].stays)).toBe(true)
  })

  it('keep the words the shop typed, and put a new line where it belongs', () => {
    const typed = [{ ...STANDARD_LINES[0], t: 'Perfect Snacks' }]
    expect(fillLayout(LAYOUTS[1], typed).find((l) => l.k === 'name')?.t).toBe('Perfect Snacks')
    expect(placeFor('second', STANDARD_LINES, -1)).toBe(1)
    expect(placeFor('logo', STANDARD_LINES, -1)).toBe(0)
    expect(STANDARD_LINES[placeFor('wifi', STANDARD_LINES, -1)].k).toBe('thanks')
    expect(placeFor('own', STANDARD_LINES, 3)).toBe(4)
  })
})
