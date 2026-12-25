/**
 * The food of the Food Tower games, drawn in code: nothing to download, sharp on
 * every screen. Each piece stands on y = 0 with its top at y = -h. The colours
 * belong to the drawings, so they are here and not in the design tokens.
 */
export type G = CanvasRenderingContext2D
type Fill = string | CanvasGradient
type Paint = (g: G, h: number) => void

/** Half the width of a layer, half the height of its round top. */
export const RX = 84
export const RY = 15
export const TAU = Math.PI * 2
/** Half the width of an ice cream scoop. */
const CR = 62

/** How tall each piece is. */
export const LAYERS: Record<string, number> = {
  salad: 18,
  tikki: 30,
  cheese: 9,
  tomato: 15,
  onion: 11,
  paneer: 28,
  crown: 62,
  base: 30,
  i_base: 46,
  i_straw: 38,
  i_mango: 38,
  i_choc: 38,
  i_mint: 38,
  i_van: 38,
  i_top: 34,
  c_base: 28,
  c_van: 28,
  c_choc: 28,
  c_pink: 28,
  c_cream: 13,
  c_berry: 15,
  c_top: 24,
}
/** What stands out above a piece's top. */
export const EXTRA: Record<string, number> = {
  i_straw: 24,
  i_mango: 24,
  i_choc: 24,
  i_mint: 24,
  i_van: 24,
  i_top: 40,
  c_berry: 8,
  c_top: 50,
}

/** The same crumbs and seeds every time a piece is drawn. */
let seed = 7
export const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
export const reseed = () => {
  seed = 7
}

export function makeCanvas(w: number, h: number, scale: number): [HTMLCanvasElement, G] {
  const c = document.createElement('canvas')
  c.width = Math.ceil(w * scale)
  c.height = Math.ceil(h * scale)
  const g = c.getContext('2d')!
  g.scale(scale, scale)
  return [c, g]
}
const side = (g: G, rx: number, a: string, b: string, c: string) => {
  const l = g.createLinearGradient(-rx, 0, rx, 0)
  l.addColorStop(0, a)
  l.addColorStop(0.32, b)
  l.addColorStop(0.6, b)
  l.addColorStop(1, c)
  return l
}
export const ell = (g: G, X: number, Y: number, a: number, b: number, f: Fill) => {
  g.fillStyle = f
  g.beginPath()
  g.ellipse(X, Y, a, b, 0, 0, TAU)
  g.fill()
}
function drum(g: G, rx: number, h: number, f: Fill, top: string, bulge = 5) {
  g.fillStyle = f
  g.beginPath()
  g.moveTo(-rx, -h)
  g.bezierCurveTo(-rx - bulge, -h * 0.7, -rx - bulge, -h * 0.2, -rx + 3, 0)
  g.ellipse(0, 0, rx - 3, RY, 0, Math.PI, 0, true)
  g.bezierCurveTo(rx + bulge, -h * 0.2, rx + bulge, -h * 0.7, rx, -h)
  g.fill()
  ell(g, 0, -h, rx, RY, top)
}
const dots = (g: G, n: number, rx: number, h: number, cols: string[], s: number) => {
  for (let i = 0; i < n; i++) {
    const a = rnd() * 2 - 1,
      X = a * rx,
      front = Math.sqrt(1 - a * a) * RY
    ell(g, X, front - rnd() * h, s * (0.5 + rnd()), s * (0.4 + rnd() * 0.6), cols[i % cols.length])
  }
}
const gloss = (g: G, X: number, Y: number, a: number, b: number, r: number, o = 0.4) => {
  g.save()
  g.translate(X, Y)
  g.rotate(r)
  ell(g, 0, 0, a, b, `rgba(255,255,255,${o})`)
  g.restore()
}
function scoop(g: G, [lite, mid, dark, fleck]: string[]) {
  const l = g.createRadialGradient(-20, -44, 6, 0, -26, 72)
  l.addColorStop(0, lite)
  l.addColorStop(0.45, mid)
  l.addColorStop(1, dark)
  g.fillStyle = l
  g.beginPath()
  g.arc(0, -6, CR - 3, Math.PI, 0)
  g.ellipse(0, -6, CR - 3, 13, 0, 0, Math.PI)
  g.fill()
  for (let i = 0; i <= 8; i++) {
    const a = Math.PI * (1 - i / 8)
    g.beginPath()
    g.ellipse(
      Math.cos(a) * (CR - 8),
      Math.sin(a) * 10 - 4 + (i % 2 ? 5 : 0),
      13,
      11 + (i % 3) * 2,
      0,
      0,
      TAU,
    )
    g.fill()
  }
  for (let i = 0; i < 26; i++) {
    const a = rnd() * Math.PI,
      r = rnd() * 50
    ell(
      g,
      Math.cos(a) * r,
      -10 - Math.sin(a) * r * 0.85,
      1.5 + rnd() * 2.5,
      1 + rnd() * 1.8,
      i % 2 ? fleck : dark,
    )
  }
  gloss(g, -24, -44, 15, 7, -0.6, 0.5)
}

const icing = (g: G, h: number, c: string, o = 0) => {
  ell(g, 0, -h, RX + 3, RY + 1, c)
  g.fillStyle = c
  for (let i = 0; i <= 11; i++) {
    const a = Math.PI * (1 - i / 11),
      X = Math.cos(a) * (RX - 5),
      Y = Math.sin(a) * RY - h
    g.beginPath()
    g.roundRect(X - 9, Y - 3, 18, 8 + ((i * 5 + o) % 4) * 4.5, 9)
    g.fill()
  }
}
const sponge = (g: G, h: number, a: string, b: string, c: string, t: string) => {
  drum(g, RX, h, side(g, RX, a, b, c), t, 2)
  dots(g, 30, RX - 4, h - 4, [a, t], 1.5)
}

const PAINT: Record<string, Paint> = {
  base(g, h) {
    drum(g, RX, h, side(g, RX, '#b8621b', '#f0a144', '#a85414'), '#ffe2ad', 6)
    ell(g, 0, -h, RX - 7, RY - 3, '#fff0cf')
    g.strokeStyle = 'rgba(255,255,255,.4)'
    g.lineWidth = 5
    g.lineCap = 'round'
    g.beginPath()
    g.moveTo(-60, -6)
    g.quadraticCurveTo(-46, 1, -28, 4)
    g.stroke()
  },
  tikki(g, h) {
    g.fillStyle = side(g, RX, '#6b2f10', '#b8642a', '#5a240a')
    g.beginPath()
    for (let i = 0; i <= 40; i++) {
      const a = Math.PI * (1 - i / 40)
      g.lineTo(Math.cos(a) * (RX + 3 + rnd() * 4), Math.sin(a) * RY + rnd() * 4)
    }
    g.lineTo(RX, -h)
    g.lineTo(-RX, -h)
    g.fill()
    ell(g, -RX + 1, -h / 2, 7, h / 2, '#6b2f10')
    ell(g, RX - 1, -h / 2, 7, h / 2, '#5a240a')
    ell(g, 0, -h, RX, RY, '#c9783a')
    dots(g, 60, RX - 3, h - 3, ['#e09a50', '#7d3a14', '#d9893f', '#4f8a35', '#f0b468'], 3)
  },
  cheese(g, h) {
    const f = side(g, RX, '#f0a000', '#ffd02e', '#ec9a00')
    g.fillStyle = f
    g.beginPath()
    g.moveTo(-RX - 4, -h)
    g.lineTo(-RX - 5, 2)
    g.quadraticCurveTo(-70, 12, -62, 13)
    g.quadraticCurveTo(-46, 38, -32, 15)
    g.quadraticCurveTo(-8, 17, 4, 16)
    g.quadraticCurveTo(24, 48, 44, 13)
    g.quadraticCurveTo(52, 18, 62, 11)
    g.lineTo(RX + 5, 1)
    g.lineTo(RX + 4, -h)
    g.fill()
    ell(g, 0, -h, RX + 4, RY, '#ffdf62')
    g.strokeStyle = 'rgba(255,255,255,.55)'
    g.lineWidth = 3
    g.lineCap = 'round'
    g.beginPath()
    g.moveTo(-72, 1)
    g.quadraticCurveTo(-50, 9, -24, 10)
    g.stroke()
  },
  salad(g, h) {
    for (const [c, dy, e] of [
      ['#2e7d2c', 5, 9],
      ['#57b13a', -1, 7],
      ['#8fd655', -7, 3],
    ] as [string, number, number][]) {
      g.fillStyle = c
      g.beginPath()
      g.moveTo(-RX - e, -h)
      for (let i = 0; i <= 16; i++) {
        const a = Math.PI * (1 - i / 16),
          r = RX + e + (i % 2 ? 7 : -2)
        g.quadraticCurveTo(
          Math.cos(a + 0.1) * (r + 4),
          Math.sin(a) * RY + dy + (i % 2 ? 10 : 2),
          Math.cos(a) * r,
          Math.sin(a) * RY + dy + (i % 2 ? 6 : -2),
        )
      }
      g.lineTo(RX + e, -h)
      g.fill()
    }
    ell(g, 0, -h, RX + 4, RY, '#a5e268')
  },
  tomato(g, h) {
    drum(g, RX - 2, h, side(g, RX, '#a3121c', '#ee3a34', '#94101a'), '#ff7a66', 3)
    ell(g, 0, -h, RX - 9, RY - 3, '#f4513f')
    g.strokeStyle = 'rgba(255,255,255,.6)'
    g.lineWidth = 3.5
    g.lineCap = 'round'
    g.beginPath()
    g.moveTo(-62, 0)
    g.quadraticCurveTo(-40, 7, -14, 8)
    g.stroke()
  },
  onion(g, h) {
    drum(g, RX - 5, h, side(g, RX, '#8c2c72', '#d970b8', '#7f2466'), '#fbe6f5', 2)
    for (const r of [62, 42, 22]) {
      g.strokeStyle = '#d58abf'
      g.lineWidth = 3
      g.beginPath()
      g.ellipse(0, -h, r, (r * RY) / RX, 0, 0, TAU)
      g.stroke()
    }
    g.strokeStyle = '#fbe6f5'
    g.lineWidth = 2.5
    g.beginPath()
    g.ellipse(0, -h / 2 + 1, RX - 5, RY, 0, 0.1, Math.PI - 0.1)
    g.stroke()
  },
  paneer(g, h) {
    drum(g, RX - 4, h, side(g, RX, '#d9b27a', '#fff1cf', '#cfa369'), '#fff8e6', 4)
    g.strokeStyle = '#a8622a'
    g.lineWidth = 6
    g.lineCap = 'round'
    for (let i = -3; i <= 3; i++) {
      const X = i * 22,
        y = Math.sqrt(1 - (X / RX) ** 2) * RY
      g.beginPath()
      g.moveTo(X - 5, y - 5)
      g.lineTo(X + 5, y - h + 7)
      g.stroke()
    }
    dots(g, 16, RX - 10, h - 8, ['#4f8a35', '#c4461c'], 2)
  },
  crown(g, h) {
    g.fillStyle = side(g, RX, '#b05a16', '#f3a848', '#9c4a0e')
    g.beginPath()
    g.moveTo(-RX, -8)
    g.bezierCurveTo(-RX - 4, -h * 1.05, -34, -h - 8, 0, -h - 8)
    g.bezierCurveTo(34, -h - 8, RX + 4, -h * 1.05, RX, -8)
    g.ellipse(0, -4, RX, RY, 0, 0, Math.PI)
    g.fill()
    g.fillStyle = 'rgba(255,255,255,.28)'
    g.beginPath()
    g.ellipse(-34, -h * 0.72, 24, 11, -0.55, 0, TAU)
    g.fill()
    for (const [X, Y, a] of [
      [-52, -26, 0.7],
      [-26, -20, 0.2],
      [4, -28, -0.4],
      [34, -20, 0.5],
      [58, -28, -0.6],
      [-38, -44, -0.3],
      [-8, -50, 0.6],
      [22, -46, 0.1],
      [44, -44, -0.8],
      [8, -62, 0.3],
      [-20, -62, -0.5],
    ]) {
      g.save()
      g.translate(X, Y)
      g.rotate(a)
      ell(g, 0, 1.5, 5, 3, 'rgba(90,36,10,.5)')
      ell(g, 0, 0, 5, 3, '#fff3d6')
      g.restore()
    }
  },
  i_base(g, h) {
    const f = side(g, CR, '#b86e22', '#f0b25a', '#a55e18')
    g.fillStyle = f
    g.beginPath()
    g.moveTo(-CR - 3, -h)
    g.lineTo(-38, 0)
    g.ellipse(0, 0, 38, 9, 0, Math.PI, 0, true)
    g.lineTo(CR + 3, -h)
    g.fill()
    g.save()
    g.clip()
    g.strokeStyle = 'rgba(140,76,18,.55)'
    g.lineWidth = 2.5
    for (let i = -9; i < 10; i++) {
      g.beginPath()
      g.moveTo(i * 15, -h - 4)
      g.lineTo(i * 15 + 42, 14)
      g.moveTo(i * 15, -h - 4)
      g.lineTo(i * 15 - 42, 14)
      g.stroke()
    }
    g.restore()
    ell(g, 0, -h, CR + 4, 13, '#f7c678')
    ell(g, 0, -h, CR - 3, 9, '#c98436')
  },
  i_straw(g) {
    scoop(g, ['#ffd3de', '#ff8fab', '#e25a80', '#d23b63'])
  },
  i_mango(g) {
    scoop(g, ['#ffe9a3', '#ffbd3d', '#ee8d12', '#fff0b8'])
  },
  i_choc(g) {
    scoop(g, ['#b27a55', '#7a4527', '#4f2814', '#d9a47e'])
  },
  i_mint(g) {
    scoop(g, ['#e2fbe9', '#9fe3b8', '#5fbd88', '#4a2a18'])
  },
  i_van(g) {
    scoop(g, ['#fffdf2', '#ffeec6', '#ecc988', '#c99a52'])
  },
  i_top(g) {
    g.save()
    g.translate(30, -20)
    g.rotate(0.32)
    g.fillStyle = '#d8923f'
    g.beginPath()
    g.roundRect(-7, -46, 14, 56, 4)
    g.fill()
    g.strokeStyle = '#8a4a16'
    g.lineWidth = 2
    for (let i = 0; i < 4; i++) {
      g.beginPath()
      g.moveTo(-6, -38 + i * 11)
      g.lineTo(6, -34 + i * 11)
      g.stroke()
    }
    g.restore()
    for (const [r, Y] of [
      [46, -4],
      [35, -16],
      [22, -27],
    ]) {
      ell(g, 0, Y + 3, r, 11, '#e9dccd')
      ell(g, 0, Y, r, 11, '#fffaf2')
    }
    for (let i = 0; i < 14; i++) {
      g.save()
      g.translate((rnd() * 2 - 1) * 34, -4 - rnd() * 20)
      g.rotate(rnd() * 3)
      g.fillStyle = ['#e23744', '#1fa6a0', '#ffc93c'][i % 3]
      g.fillRect(-4, -1.5, 8, 3)
      g.restore()
    }
    g.strokeStyle = '#4f8a35'
    g.lineWidth = 3
    g.beginPath()
    g.moveTo(-2, -46)
    g.quadraticCurveTo(2, -62, 14, -66)
    g.stroke()
    ell(g, -2, -40, 13, 13, '#d81f33')
    gloss(g, -7, -45, 4, 3, -0.5, 0.7)
  },
  c_base(g, h) {
    sponge(g, h, '#4a2413', '#8a4f2e', '#3f1d0e', '#7a4022')
    icing(g, h, '#ffd9e2', 1)
  },
  c_van(g, h) {
    sponge(g, h, '#d99c37', '#ffdf8f', '#cc8d29', '#ffe9ae')
    icing(g, h, '#fff', 2)
  },
  c_choc(g, h) {
    sponge(g, h, '#4a2413', '#8a4f2e', '#3f1d0e', '#7a4022')
    icing(g, h, '#ff9db5', 3)
  },
  c_pink(g, h) {
    sponge(g, h, '#d9537a', '#ff9db5', '#c94369', '#ffc2d1')
    icing(g, h, '#5b2c18')
  },
  c_cream(g, h) {
    ell(g, 0, -h, RX, RY, '#fff')
    g.fillStyle = '#fff'
    g.fillRect(-RX, -h, RX * 2, h)
    for (let i = 0; i <= 12; i++) {
      const a = Math.PI * (1 - i / 12),
        X = Math.cos(a) * RX,
        Y = Math.sin(a) * RY - 3
      ell(g, X, Y + 2, 11, 9, '#e3d5cf')
      ell(g, X, Y, 10, 8, '#fffaf5')
    }
  },
  c_berry(g, h) {
    ell(g, 0, -h + 4, RX - 2, RY, '#fff3ee')
    g.fillStyle = '#fff3ee'
    g.fillRect(-RX + 2, -h + 4, RX * 2 - 4, h - 4)
    ell(g, 0, 0, RX - 2, RY, '#fff3ee')
    for (let i = 0; i <= 9; i++) {
      const a = Math.PI * (1 - i / 9),
        X = Math.cos(a) * (RX - 6),
        Y = Math.sin(a) * RY - 4
      g.fillStyle = '#d81f33'
      g.beginPath()
      g.moveTo(X - 10, Y - 7)
      g.quadraticCurveTo(X, Y - 14, X + 10, Y - 7)
      g.quadraticCurveTo(X + 8, Y + 6, X, Y + 9)
      g.quadraticCurveTo(X - 8, Y + 6, X - 10, Y - 7)
      g.fill()
      ell(g, X - 3, Y - 2, 1.2, 1.6, '#ffd45e')
      ell(g, X + 4, Y + 1, 1.2, 1.6, '#ffd45e')
      ell(g, X, Y - 10, 7, 2.5, '#4f9a2f')
    }
  },
  c_top(g, h) {
    drum(g, RX, h, side(g, RX, '#e6d3cc', '#fffaf6', '#dcc6be'), '#fff', 2)
    icing(g, h, '#ff7f9f', 1)
    for (let i = 0; i < 26; i++) {
      const a = rnd() * TAU,
        r = Math.sqrt(rnd())
      g.save()
      g.translate(Math.cos(a) * r * 70, -h + Math.sin(a) * r * 9)
      g.rotate(rnd() * 3)
      g.fillStyle = ['#fff', '#1fa6a0', '#ffc93c'][i % 3]
      g.fillRect(-4, -1.3, 8, 2.6)
      g.restore()
    }
    for (const X of [-38, 0, 38]) {
      g.fillStyle = X ? '#1fa6a0' : '#ffc93c'
      g.beginPath()
      g.roundRect(X - 5, -h - 40, 10, 42, 3)
      g.fill()
      g.strokeStyle = '#fff'
      g.lineWidth = 3
      for (let k = 0; k < 3; k++) {
        g.beginPath()
        g.moveTo(X - 5, -h - 6 - k * 12)
        g.lineTo(X + 5, -h - 12 - k * 12)
        g.stroke()
      }
      g.strokeStyle = '#3a0f1a'
      g.lineWidth = 2
      g.beginPath()
      g.moveTo(X, -h - 40)
      g.lineTo(X, -h - 46)
      g.stroke()
    }
  },
}

export const paintLayer = (g: G, name: string, h = LAYERS[name]) => PAINT[name](g, h)
