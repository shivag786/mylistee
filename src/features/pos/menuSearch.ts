/** Menu search shared by the POS menu and Quick order. */

/** "3*paneer" or "3x paneer": three of what is found. */
export function splitQty(raw: string): { qty: number; text: string } {
  const m = raw.match(/^\s*(\d{1,2})\s*[*x×]\s*(.*)$/i)
  if (m && Number(m[1]) > 0) return { qty: Math.min(50, Number(m[1])), text: m[2] }
  return { qty: 1, text: raw }
}

const words = (s: string) => s.toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean)

/**
 * How well a dish matches what was typed: the name starting with it, a word
 * starting with it, the initials ("cp" → Cheese Pizza), every typed word in
 * the name, then the section's name. 0 = no match.
 */
export function score(name: string, section: string, q: string): number {
  const n = name.toLowerCase()
  if (n.startsWith(q)) return 100 - Math.min(20, n.length - q.length) / 10
  const w = words(n)
  if (w.some((x) => x.startsWith(q))) return 80
  const compact = q.replace(/\s+/g, '')
  if (compact.length >= 2 && w.map((x) => x[0]).join('').startsWith(compact)) return 70
  const parts = words(q)
  if (parts.length > 0 && parts.every((p) => w.some((x) => x.startsWith(p)))) return 60
  if (n.includes(q)) return 50
  if (parts.length > 0 && parts.every((p) => n.includes(p))) return 40
  if (section.toLowerCase().includes(q)) return 20
  return 0
}

