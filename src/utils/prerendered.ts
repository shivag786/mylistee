/**
 * Pages written out by scripts/prerender.tsx show that copy until the app has
 * the real page up. main.tsx keeps the copy; the page calls `showApp` when ready.
 */
let show: (() => void) | null = null

export function keepPrerendered(reveal: () => void): void {
  show = reveal
}

/** The live page is up: drop the written-out copy. Does nothing when there is none. */
export function showApp(): void {
  show?.()
  show = null
}
