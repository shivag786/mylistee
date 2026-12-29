import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type RefObject } from 'react'

/** How long a finger rests on a line before it lifts, so the page still scrolls. */
const HOLD_MS = 260
/** A press that moves this far is not a tap. */
const MOVE_PX = { mouse: 4, touch: 8 }
/** Near the top or bottom of the screen the page moves along. */
const EDGE_PX = 80
const SCROLL_PX = 9

/**
 * Where the held line goes when the pointer is `y` px down the list: it passes
 * a neighbour only past that one's middle, so lines of any height never jump
 * back and forth.
 */
export function placeAt(ids: string[], heights: ReadonlyMap<string, number>, id: string, y: number): string[] {
  const next = [...ids]
  const height = (k: string) => heights.get(k) ?? 0
  let at = next.indexOf(id)
  if (at < 0) return ids
  let top = next.slice(0, at).reduce((sum, k) => sum + height(k), 0)
  const swap = (a: number, b: number) => ([next[a], next[b]] = [next[b], next[a]])
  while (at < next.length - 1 && y > top + height(id) + height(next[at + 1]) / 2) {
    top += height(next[at + 1])
    swap(at, at + 1)
    at++
  }
  while (at > 0 && y < top - height(next[at - 1]) / 2) {
    top -= height(next[at - 1])
    swap(at, at - 1)
    at--
  }
  return next.every((k, i) => k === ids[i]) ? ids : next
}

export interface Held {
  id: string
  ids: string[]
  /** The lifted copy's place on the screen and width. */
  left: number
  width: number
}

/**
 * Moves lines of a list with a mouse (at once) or a finger (after a short
 * hold). Only `held.ids` changes on the way; `onDrop` gets the final order.
 * Escape puts the line back.
 */
export function useLineDrag({ list, ids, onTap, onDrop }: {
  list: RefObject<HTMLUListElement | null>
  ids: string[]
  onTap: (id: string) => void
  onDrop: (ids: string[]) => void
}) {
  const [held, setHeld] = useState<Held | null>(null)
  const ghost = useRef<HTMLDivElement>(null)
  /** Ends whatever press is going on, without dropping. */
  const stop = useRef<(() => void) | null>(null)
  useEffect(() => () => stop.current?.(), [])

  function press(e: ReactPointerEvent<HTMLElement>, id: string) {
    if (e.button || stop.current) return
    const el = e.currentTarget
    const mouse = e.pointerType === 'mouse'
    const pointer = e.pointerId
    const from = { x: e.clientX, y: e.clientY }
    let y = e.clientY
    let order = ids
    let lifted = false
    let grab = 0
    let timer = 0
    let frame = 0
    const heights = new Map<string, number>()

    const follow = () => {
      if (ghost.current) ghost.current.style.transform = `translateY(${y - grab}px) rotate(-1deg)`
      const top = list.current?.getBoundingClientRect().top
      if (top === undefined) return
      const next = placeAt(order, heights, id, y - top)
      if (next === order) return
      order = next
      setHeld((h) => h && { ...h, ids: next })
    }
    const tick = () => {
      const by = y < EDGE_PX ? -SCROLL_PX : y > window.innerHeight - EDGE_PX ? SCROLL_PX : 0
      if (by) window.scrollBy(0, by)
      follow()
      frame = requestAnimationFrame(tick)
    }
    const lift = () => {
      lifted = true
      const box = el.getBoundingClientRect()
      grab = Math.min(from.y - box.top, box.height)
      for (const li of Array.from(list.current?.children ?? [])) {
        if (li instanceof HTMLElement && li.dataset.id) heights.set(li.dataset.id, li.offsetHeight)
      }
      setHeld({ id, ids: order, left: box.left, width: box.width })
      if (!mouse) navigator.vibrate?.(12)
      frame = requestAnimationFrame(tick)
    }
    const move = (m: PointerEvent) => {
      if (m.pointerId !== pointer) return
      y = m.clientY
      if (lifted) return follow()
      if (Math.hypot(m.clientX - from.x, m.clientY - from.y) < MOVE_PX[mouse ? 'mouse' : 'touch']) return
      if (mouse) lift()
      else end()
    }
    const up = (u: PointerEvent) => {
      if (u.pointerId !== pointer) return
      const was = lifted
      end()
      if (!was) onTap(id)
      else if (order !== ids) onDrop(order)
    }
    const cancel = (c: PointerEvent) => c.pointerId === pointer && end()
    const key = (k: KeyboardEvent) => k.key === 'Escape' && end()
    // A finger that has lifted a line must not scroll the page: only a listener that is not passive can say so.
    const still = (t: TouchEvent) => lifted && t.preventDefault()
    const end = () => {
      window.clearTimeout(timer)
      cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', cancel)
      window.removeEventListener('keydown', key)
      window.removeEventListener('touchmove', still)
      stop.current = null
      setHeld(null)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', cancel)
    window.addEventListener('keydown', key)
    window.addEventListener('touchmove', still, { passive: false })
    stop.current = end
    if (!mouse) timer = window.setTimeout(lift, HOLD_MS)
  }

  return { held, ghost, press }
}
