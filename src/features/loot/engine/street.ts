/** What the runners run through when the camera is off: an evening market, drawn once. */
const stall = (x: number, w: number, wall: string, cloth: string, sign: string) =>
  `<path d="M${x} 190h${w}v330h-${w}z" fill="${wall}"/><path d="M${x + 14} 300h${w - 28}v220h-${w - 28}z" fill="#5a3418"/>` +
  `<path d="M${x + 24} 330h${w - 48}v70h-${w - 48}z" fill="#ffd98a"/><path d="M${x - 8} 262h${w + 16}l14 52h-${w + 44}z" fill="${cloth}"/>` +
  [0, 1, 2, 3].map((i) => `<path d="M${x - 8 + (i * (w + 16)) / 4} 262h${(w + 16) / 8}l4 52h-${(w + 16) / 8 + 4}z" fill="#fff6dd"/>`).join('') +
  `<rect x="${x + 20}" y="212" width="${w - 40}" height="36" rx="8" fill="${sign}"/>`

const lamps = Array.from(
  { length: 22 },
  (_, i) => `<circle cx="${i * 64 + 20}" cy="${120 + Math.sin(i * 1.1) * 16}" r="8" fill="${['#fff3b8', '#ffd75e', '#ffb35c'][i % 3]}"/>`,
).join('')

const STREET =
  'data:image/svg+xml,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="1400" height="520" viewBox="0 0 1400 520"><defs><linearGradient id="k" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f7b65a"/><stop offset=".6" stop-color="#ffe0a3"/><stop offset="1" stop-color="#ffe9bd"/></linearGradient><filter id="f" x="0" y="0" width="1" height="1"><feGaussianBlur stdDeviation="4.5" edgeMode="duplicate"/></filter></defs><path fill="url(#k)" d="M0 0h1400v520H0z"/><g filter="url(#f)"><path d="M0 210h90v-60h120v40h130v-90h110v70h150v-50h130v80h120v-60h140v30h130v-80h120v70h160v360H0z" fill="#e0a566" opacity=".6"/>` +
      stall(40, 230, '#c98a50', '#198077', '#0d4a45') +
      stall(330, 260, '#b9744a', '#fac83a', '#16403c') +
      stall(650, 220, '#d39a5e', '#e0782e', '#5a3418') +
      stall(930, 270, '#bd7d4b', '#198077', '#0d4a45') +
      stall(1250, 130, '#c98a50', '#fac83a', '#5a3418') +
      `${lamps}</g></svg>`,
  )

export function createStreet() {
  const img = new Image()
  img.src = STREET
  /** `pan` is how far the look has turned and `round` the whole circle, both in pixels. */
  return (g: CanvasRenderingContext2D, W: number, H: number, ground: number, K: number, pan: number, round: number) => {
    const h = H * 0.72
    // A whole number of houses in the circle, so that it closes.
    const w = round / Math.max(1, Math.round(round / ((h * 1400) / 520)))
    const rest = (by: number, every: number) => ((by % every) + every) % every
    g.fillStyle = '#f7b65a'
    g.fillRect(0, 0, W, H)
    if (img.complete) for (let x = -rest(pan, w); x < W; x += w) g.drawImage(img, x, 0, w + 1, h)
    const floor = g.createLinearGradient(0, H * 0.7, 0, H)
    floor.addColorStop(0, '#b98250')
    floor.addColorStop(0.25, '#c9935d')
    floor.addColorStop(1, '#8f5c36')
    g.fillStyle = floor
    g.fillRect(0, H * 0.7, W, H * 0.3)
    g.fillStyle = '#e8c79a'
    g.fillRect(0, H * 0.7, W, H * 0.022)
    // Paving, towards the eye.
    g.strokeStyle = '#7a4a2955'
    g.lineWidth = 2
    const top = H * 0.722
    const slab = 240 * K
    // So that the floor under their feet goes with the houses.
    const slide = rest(pan / 0.75, slab)
    g.beginPath()
    for (let i = -14; i < 16 + W / slab; i++) {
      const x = W / 2 + (i - 1) * slab - slide
      g.moveTo(W / 2 + (x - W / 2) * 0.45, top)
      g.lineTo(W / 2 + (x - W / 2) * 1.28, H)
    }
    for (const y of [LERP(top, ground, 0.45), LERP(top, H, 0.62)]) {
      g.moveTo(0, y)
      g.lineTo(W, y)
    }
    g.stroke()
  }
}
const LERP = (a: number, b: number, t: number) => a + (b - a) * t
