import { useCallback, useEffect, useState } from 'react'
import { billLine, STANDARD_LINES, type BillDesign, type BillDesignLine, type BillLineKind } from '../billDesign'
import type { BillLogo } from '../billLogo'
import { fillLayout, placeFor, type Layout } from './billKinds'

/** A line while it is being edited: the id keeps it apart from others of its kind. */
export interface EditorLine extends BillDesignLine {
  id: string
}

export interface EditorState {
  lines: EditorLine[]
  logo: BillLogo | null
}

const HISTORY = 60
let nextId = 0
const withIds = (lines: BillDesignLine[]): EditorLine[] => lines.map((l) => ({ ...l, id: `line-${++nextId}` }))

export const toDesign = (s: EditorState): BillDesign => ({
  lines: s.lines.map(({ k, t, z, b, a, o, u }) => ({ k, t, z, b, a, ...(o && { o }), ...(k === 'review' && { u: u ?? null }) })),
  logo: s.logo,
})

const fromDesign = (design: BillDesign | null | undefined): EditorState => ({
  lines: withIds(design?.lines ?? STANDARD_LINES),
  logo: design?.logo ?? null,
})

/** Changes not saved yet, kept while this tab is open: going to the GST page and back loses nothing. */
const draftKey = (shop: string) => `listee.bill-draft.${shop}`

function readDraft(shop: string, base: BillDesign): BillDesign | null {
  try {
    const draft = JSON.parse(sessionStorage.getItem(draftKey(shop)) ?? 'null') as { base: string; design: BillDesign } | null
    // Saved from another device since: that one wins.
    return draft?.base === JSON.stringify(base) ? draft.design : null
  } catch {
    return null
  }
}

function writeDraft(shop: string, base: BillDesign, design: BillDesign | null) {
  try {
    if (design) sessionStorage.setItem(draftKey(shop), JSON.stringify({ base: JSON.stringify(base), design }))
    else sessionStorage.removeItem(draftKey(shop))
  } catch {
    /* private window: only the draft is lost */
  }
}

const same = (a: EditorState, b: EditorState) => JSON.stringify(toDesign(a)) === JSON.stringify(toDesign(b))

/**
 * The bill being laid out, with undo, redo and what is not saved yet. A new
 * review QR opens `reviewLink` until the shop puts its own.
 */
export function useBillEditor(saved: BillDesign | null | undefined, reviewLink: string, shop: string) {
  const [base, setBase] = useState(() => fromDesign(saved))
  const [now, setNow] = useState(() => {
    const draft = readDraft(shop, toDesign(base))
    return draft ? fromDesign(draft) : base
  })
  const [past, setPast] = useState<EditorState[]>([])
  const [future, setFuture] = useState<EditorState[]>([])
  const [picked, setPicked] = useState<string | null>(null)
  /** Letters typed one after another are one step back, not many. */
  const [typing, setTyping] = useState<string | null>(null)
  const dirty = !same(now, base)

  useEffect(() => writeDraft(shop, toDesign(base), dirty ? toDesign(now) : null), [shop, base, now, dirty])

  // Closing the tab with changes not saved: the browser asks first.
  useEffect(() => {
    if (!dirty) return
    const ask = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', ask)
    return () => window.removeEventListener('beforeunload', ask)
  }, [dirty])

  const change = useCallback(
    (next: EditorState, step: string | null = null) => {
      if (step === null || step !== typing) setPast((p) => [...p.slice(1 - HISTORY), now])
      setTyping(step)
      setFuture([])
      setNow(next)
    },
    [now, typing],
  )

  const linked = (l: EditorLine): EditorLine => (l.k === 'review' && !l.u ? { ...l, u: reviewLink } : l)

  function travel(from: EditorState[], setFrom: typeof setPast, setTo: typeof setPast) {
    const to = from.at(-1)
    if (!to) return
    setFrom(from.slice(0, -1))
    setTo((l) => [...l, now])
    setTyping(null)
    setNow(to)
    if (!to.lines.some((l) => l.id === picked)) setPicked(null)
  }

  return {
    now,
    dirty,
    picked: now.lines.find((l) => l.id === picked) ?? null,
    pick: setPicked,
    canUndo: past.length > 0,
    canRedo: future.length > 0,
    undo: () => travel(past, setPast, setFuture),
    redo: () => travel(future, setFuture, setPast),
    /** `step` names a run of small changes (typing in one line) that undo together. */
    edit: (id: string, patch: Partial<BillDesignLine>, step?: string) =>
      change({ ...now, lines: now.lines.map((l) => (l.id === id ? { ...l, ...patch } : l)) }, step),
    arrange: (lines: EditorLine[]) => change({ ...now, lines }),
    remove: (id: string) => {
      change({ ...now, lines: now.lines.filter((l) => l.id !== id) })
      setPicked(null)
    },
    add: (k: BillLineKind) => {
      const line = linked(withIds([billLine(k)])[0])
      const lines = [...now.lines]
      lines.splice(placeFor(k, lines, lines.findIndex((l) => l.id === picked)), 0, line)
      change({ ...now, lines })
      setPicked(line.id)
    },
    setLogo: (logo: BillLogo | null) => change({ ...now, logo }),
    use: (layout: Layout) => {
      change({ ...now, lines: withIds(fillLayout(layout, now.lines)).map(linked) })
      setPicked(null)
    },
    markSaved: () => setBase(now),
    /** Back to the standard bill, already saved. */
    reset: () => {
      const standard = fromDesign(null)
      setBase(standard)
      change(standard)
      setPicked(null)
    },
  }
}

export type BillEditor = ReturnType<typeof useBillEditor>

/** Puts the shown lines in their new order; lines that print nothing now stay after the one they followed. */
export function arrangeShown(all: EditorLine[], shown: EditorLine[]): EditorLine[] {
  const visible = new Set(shown.map((l) => l.id))
  const following = new Map<string, EditorLine[]>()
  let last = ''
  for (const l of all) {
    if (visible.has(l.id)) last = l.id
    else following.set(last, [...(following.get(last) ?? []), l])
  }
  return [...(following.get('') ?? []), ...shown.flatMap((l) => [l, ...(following.get(l.id) ?? [])])]
}
