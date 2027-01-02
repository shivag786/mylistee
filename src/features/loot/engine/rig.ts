/**
 * The runners of Listee Loot: a body from a picture, arms and legs on two-bone
 * joints, and a face drawn live. Every pose is a set of numbers, so a walk can
 * turn into a fall at any moment. Units: a body is 300 high, the ground is y = 0.
 */
import burger from '@/assets/loot/burger.webp'
import chai from '@/assets/loot/chai.webp'
import samosa from '@/assets/loot/samosa.webp'
import thali from '@/assets/loot/thali.webp'

type Ctx = CanvasRenderingContext2D
export type RunnerKey = 'samosa' | 'chai' | 'burger'
export type Gait = 'walk' | 'jog' | 'run'
type Pair = [number, number]
type Keys = Pair[]

interface Runner {
  /** Height in the picture, and the hips in it. */
  h: number
  c: Pair
  hip: Pair
  sh: [Pair, Pair]
  leg: number
  arm: number
  /** Half its width when it lies down. */
  wd: number
  lr: Pair
  ar: Pair
  /** Dark, middle and light of its limbs. */
  col: [string, string, string]
  lid: string
  eye: [number, number, number, number][]
  br: [number, number, number, number][]
  mo: [number, number, number, number]
  /** Filled in below. */
  s: number
  ram: string[]
  img?: HTMLImageElement
}

/** Upper lid, lower lid, brows up, brows angry, mouth open, smile, mouth width, pupil, trembling, teeth, dizzy. */
interface Mood {
  l: number
  d: number
  u: number
  n: number
  o: number
  c: number
  w: number
  q: number
  z: number
  t: number
  k: number
}
export type MoodKey = 'smirk' | 'happy' | 'laugh' | 'fear' | 'shock' | 'angry' | 'dizzy' | 'sad'
export interface Face extends Mood {
  x: number
  y: number
  T: number
}

/** x, y, turn, open, absolute target, way the elbow bends. */
type HandPose = [number, number, number?, (number | boolean)?, number?, number?]
export interface Pose {
  x: number
  y: number
  r: number
  sx: number
  sy: number
  bend: number
  feet: [number, number, number][]
  hands: HandPose[]
  lid: number
  /** Height over the ground, for the shadow. */
  air: number
  ph?: number
  star?: number
  front2?: number
  f?: Face
}
interface Joint {
  jx: number
  jy: number
  x: number
  y: number
}

export const LP = (a: number, b: number, t: number) => a + (b - a) * t
export const CL = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v)
export const SM = (t: number) => t * t * (3 - 2 * t)
export const TAU = Math.PI * 2
const hx = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)),
  blendColor = (a: string, b: string, t: number) => {
    const A = hx(a),
      B = hx(b)
    return `rgb(${A.map((v, i) => Math.round(LP(v, B[i], t)))})`
  }
/** A value between keyframes: [[second, value], ...]. */
export const KF = (t: number, k: Keys) => {
  if (t <= k[0][0]) return k[0][1]
  for (let i = 1; i < k.length; i++)
    if (t < k[i][0]) {
      const u = (t - k[i - 1][0]) / (k[i][0] - k[i - 1][0])
      return LP(k[i - 1][1], k[i][1], SM(u))
    }
  return k[k.length - 1][1]
}
const BODY: Record<RunnerKey, Omit<Runner, 's' | 'ram'>> = {
  samosa: {
    h: 375,
    c: [185, 360],
    hip: [-44, 44],
    sh: [
      [-84, -130],
      [86, -146],
    ],
    leg: 104,
    arm: 94,
    wd: 134,
    lr: [19, 15],
    ar: [17, 13],
    col: ['#7d430d', '#c27f26', '#f3bd63'],
    lid: '#d99a3c',
    eye: [
      [157, 172, 28, 27],
      [247, 165, 23, 28],
    ],
    br: [
      [155, 136, 66, -0.06],
      [240, 112, 46, 0.12],
    ],
    mo: [196, 224, 86, -0.05],
  },
  chai: {
    h: 250,
    c: [135, 243],
    hip: [-38, 38],
    sh: [
      [-112, -92],
      [116, -118],
    ],
    leg: 110,
    arm: 100,
    wd: 130,
    lr: [20, 16],
    ar: [17, 13],
    col: ['#64260f', '#a64c2c', '#d98a63'],
    lid: '#b9633f',
    eye: [
      [112, 136, 25, 27],
      [199, 124, 21, 26],
    ],
    br: [
      [104, 96, 44, -0.16],
      [200, 80, 34, 0.12],
    ],
    mo: [160, 173, 58, -0.04],
  },
  burger: {
    h: 246,
    c: [170, 243],
    hip: [-50, 50],
    sh: [
      [-116, -158],
      [116, -158],
    ],
    leg: 98,
    arm: 104,
    wd: 142,
    lr: [24, 19],
    ar: [23, 16],
    col: ['#82470f', '#cc8639', '#f6c27c'],
    lid: '#d9893a',
    eye: [
      [149, 72, 20, 21],
      [217, 72, 17, 20],
    ],
    br: [
      [147, 42, 38, -0.08],
      [219, 40, 34, 0.1],
    ],
    mo: [184, 109, 72, 0],
  },
}
const PICTURES: Record<RunnerKey, string> = { samosa, chai, burger }
const CH = Object.fromEntries(
  (Object.keys(BODY) as RunnerKey[]).map((k) => {
    const a = BODY[k]
    const ram = Array.from({ length: 10 }, (_, i) => {
      const t = i / 9
      return t < 0.5
        ? blendColor(a.col[0], a.col[1], t * 2)
        : blendColor(a.col[1], a.col[2], (t - 0.5) * 2)
    })
    return [k, { ...a, s: 300 / a.h, ram }]
  }),
) as Record<RunnerKey, Runner>

export const loadPicture = (src: string) =>
  new Promise<HTMLImageElement>((done, fail) => {
    const i = new Image()
    i.onload = () => done(i)
    i.onerror = () => fail(new Error('A picture of the game did not load.'))
    i.src = src
  })

/** All pictures of the game; nothing can be drawn before. Gives back the plate. */
export async function loadRig(): Promise<HTMLImageElement> {
  const keys = Object.keys(PICTURES) as RunnerKey[]
  const [plate, vehicle, ...bodies] = await Promise.all([
    loadPicture(thali),
    loadPicture(CAR_SVG),
    ...keys.map((k) => loadPicture(PICTURES[k])),
  ])
  keys.forEach((k, i) => (CH[k].img = bodies[i]))
  carPicture = vehicle
  return plate
}

/** Two bones of one length: where the joint between them bends to. */
const ik = (ax: number, ay: number, bx: number, by: number, l: number, sg: number): Joint => {
  let dx = bx - ax,
    dy = by - ay,
    d = Math.hypot(dx, dy) || 1
  const m = l * 2 * 0.995
  if (d > m) {
    bx = ax + (dx / d) * m
    by = ay + (dy / d) * m
    dx = bx - ax
    dy = by - ay
    d = m
  }
  const h = Math.sqrt(Math.max(0, l * l - (d * d) / 4))
  return {
    jx: (ax + bx) / 2 + (dy / d) * h * sg,
    jy: (ay + by) / 2 - (dx / d) * h * sg,
    x: bx,
    y: by,
  }
}
const tube = (g: Ctx, c: Runner, ax: number, ay: number, J: Joint, r0: number, r1: number) => {
  const qx = 2 * J.jx - (ax + J.x) / 2,
    qy = 2 * J.jy - (ay + J.y) / 2,
    N = 12,
    P: [number, number, number, number, number][] = []
  for (let i = 0; i <= N; i++) {
    const t = i / N,
      u = 1 - t,
      dx = 2 * u * (qx - ax) + 2 * t * (J.x - qx),
      dy = 2 * u * (qy - ay) + 2 * t * (J.y - qy),
      d = Math.hypot(dx, dy) || 1
    P.push([
      u * u * ax + 2 * u * t * qx + t * t * J.x,
      u * u * ay + 2 * u * t * qy + t * t * J.y,
      -dy / d,
      dx / d,
      LP(r0, r1, t),
    ])
  }
  const M = c.ram.length
  for (let l = 0; l < M; l++) {
    const f = 1 - (l * 0.85) / M,
      q = (l / M) * 0.34
    g.fillStyle = c.ram[l]
    g.beginPath()
    for (const p of P)
      g.lineTo(p[0] + p[2] * p[4] * f - q * p[4], p[1] + p[3] * p[4] * f - q * p[4])
    for (let i = N; i >= 0; i--) {
      const p = P[i]
      g.lineTo(p[0] - p[2] * p[4] * f - q * p[4], p[1] - p[3] * p[4] * f - q * p[4])
    }
    g.closePath()
    g.fill()
    g.beginPath()
    for (const p of [P[0], P[N >> 1], P[N]]) {
      g.moveTo(p[0] - q * p[4] + p[4] * f, p[1] - q * p[4])
      g.arc(p[0] - q * p[4], p[1] - q * p[4], p[4] * f, 0, TAU)
    }
    g.fill()
  }
}
const blob = (g: Ctx, c: Runner, x: number, y: number, rx: number, ry: number, a: number) => {
  g.save()
  g.translate(x, y)
  g.rotate(a)
  for (let l = 0; l < 10; l++) {
    const f = 1 - l * 0.088
    g.fillStyle = c.ram[l]
    g.beginPath()
    g.ellipse(-l * rx * 0.03, -l * ry * 0.052, rx * f, ry * f, 0, 0, TAU)
    g.fill()
  }
  g.restore()
}
const foot = (g: Ctx, c: Runner, x: number, y: number, a: number) => {
  const r = c.lr[1]
  g.save()
  g.translate(x, y)
  g.rotate(a)
  blob(g, c, r * 0.75, r * 0.15, r * 1.95, r * 1.02, 0.04)
  g.strokeStyle = c.col[0]
  g.globalAlpha = 0.55
  g.lineWidth = 2
  g.lineCap = 'round'
  g.beginPath()
  g.moveTo(r * 1.9, -r * 0.1)
  g.lineTo(r * 2.25, -r * 0.5 + r * 0.45)
  g.moveTo(r * 1.45, -r * 0.35)
  g.lineTo(r * 1.85, -r * 0.3)
  g.stroke()
  g.restore()
}
const hand = (g: Ctx, c: Runner, x: number, y: number, a: number, o: boolean) => {
  const r = c.ar[1] * 1.45
  g.save()
  g.translate(x, y)
  g.rotate(a)
  if (o)
    for (const q of [-0.75, -0.25, 0.25, 0.72])
      blob(g, c, Math.cos(q) * r * 1.35, Math.sin(q) * r * 1.35, r * 0.62, r * 0.34, q)
  blob(g, c, 0, 0, r * 1.05, r, 0)
  blob(g, c, r * 0.1, -r * 0.85, r * 0.5, r * 0.34, -0.7)
  if (!o) {
    g.strokeStyle = c.col[0]
    g.globalAlpha = 0.6
    g.lineWidth = 2
    g.lineCap = 'round'
    g.beginPath()
    for (const q of [-0.3, 0.12, 0.5]) {
      g.moveTo(r * 0.45, r * q)
      g.lineTo(r * 0.95, r * q * 0.9)
    }
    g.stroke()
  }
  g.restore()
}
const MOOD: Record<MoodKey, Mood> = {
  smirk: { l: 0.3, d: 0.06, u: 0, n: 0.1, o: 0, c: 0.7, w: 0.9, q: 1, z: 0, t: 0, k: 0 },
  happy: { l: 0.1, d: 0.16, u: 0.3, n: -0.1, o: 0.34, c: 1, w: 1, q: 1.1, z: 0, t: 1, k: 0 },
  laugh: { l: 0.3, d: 0.3, u: 0.5, n: -0.15, o: 0.85, c: 1, w: 1.1, q: 1, z: 0, t: 1, k: 0 },
  fear: { l: 0, d: 0, u: 0.75, n: -0.6, o: 0.22, c: -0.75, w: 0.85, q: 0.6, z: 1, t: 1, k: 0 },
  shock: { l: -0.1, d: -0.1, u: 1.1, n: -0.2, o: 1, c: -0.15, w: 0.55, q: 0.5, z: 0, t: 0, k: 0 },
  angry: {
    l: 0.32,
    d: 0.22,
    u: -0.5,
    n: 0.85,
    o: 0.3,
    c: -0.8,
    w: 0.95,
    q: 0.85,
    z: 0,
    t: 1,
    k: 0,
  },
  dizzy: { l: 0, d: 0, u: 0.3, n: -0.35, o: 0.5, c: -0.3, w: 0.7, q: 1, z: 0.5, t: 0, k: 1 },
  sad: { l: 0.34, d: 0.05, u: 0.35, n: -0.8, o: 0, c: -0.9, w: 0.65, q: 1.15, z: 0, t: 0, k: 0 },
}
/** Keeps the faces of one game: each slides from mood to mood and looks at (x, y), -1 to 1. */
export function createFaces() {
  const faces = new Map<string, Face>()
  return (id: string, mood: MoodKey, x: number, y: number, dt: number, talking = false): Face => {
    const M = MOOD[mood]
    const f = faces.get(id) ?? { ...M, x: 0, y: 0, T: 0 }
    faces.set(id, f)
    const e = 1 - Math.exp(-dt * 15)
    f.T += dt
    for (const k of Object.keys(M) as (keyof Mood)[]) f[k] += (M[k] - f[k]) * (k === 'k' ? 1 : e)
    f.x += (CL(x, -1, 1) - f.x) * e
    f.y += (CL(y, -1, 1) - f.y) * e
    return {
      ...f,
      o: talking
        ? Math.max(f.o * 0.6, 0.18 + 0.5 * Math.abs(Math.sin(f.T * 13) * Math.sin(f.T * 5.3)))
        : f.o,
    }
  }
}

const face = (g: Ctx, c: Runner, p: Pose) => {
  const f: Face = p.f ?? { ...MOOD.smirk, x: 0, y: 0, T: 0 },
    s = c.s,
    B = (y: number) => p.bend * (y / 300) * (y / 300) * 300,
    X = (x: number, y: number) => (x - c.c[0]) * s + B((y - c.c[1]) * s),
    Y = (y: number) => (y - c.c[1]) * s,
    T = f.T
  c.eye.forEach((e, i) => {
    const x = X(e[0], e[1]),
      y = Y(e[1]),
      big = 1 + Math.max(0, -f.l) * 0.9,
      rx = e[2] * s * big,
      ry = e[3] * s * big,
      lid = Math.max(CL(f.l, 0, 1), p.lid),
      sl = (i ? -1 : 1) * f.n
    g.fillStyle = c.col[0]
    g.globalAlpha = 0.32
    g.beginPath()
    g.ellipse(x, y + ry * 0.05, rx * 1.13, ry * 1.13, 0, 0, TAU)
    g.fill()
    g.globalAlpha = 1
    g.save()
    g.beginPath()
    g.ellipse(x, y, rx, ry, 0, 0, TAU)
    g.clip()
    let d = g.createRadialGradient(x - rx * 0.2, y - ry * 0.2, rx * 0.2, x, y, rx * 1.15)
    d.addColorStop(0, '#fffdf8')
    d.addColorStop(0.7, '#f2ebe2')
    d.addColorStop(1, '#b9a796')
    g.fillStyle = d
    g.fillRect(x - rx, y - ry, rx * 2, ry * 2)
    if (f.k > 0.5) {
      g.strokeStyle = '#3b2013'
      g.lineWidth = rx * 0.13
      g.lineCap = 'round'
      g.beginPath()
      for (let a = 0; a < 15; a += 0.3) {
        const q = (a / 15) * rx * 0.82,
          A = a + T * (i ? -7 : 7)
        g.lineTo(x + Math.cos(A) * q, y + Math.sin(A) * q)
      }
      g.stroke()
    } else {
      const ir = Math.min(rx, ry) * 0.64,
        ix = x + (f.x || 0) * rx * 0.34,
        iy = y + (f.y || 0) * ry * 0.3
      d = g.createRadialGradient(ix, iy + ir * 0.35, ir * 0.1, ix, iy, ir)
      d.addColorStop(0, '#c07a35')
      d.addColorStop(0.6, '#7a4418')
      d.addColorStop(1, '#2c1407')
      g.fillStyle = d
      g.beginPath()
      g.arc(ix, iy, ir, 0, TAU)
      g.fill()
      g.fillStyle = '#0d0603'
      g.beginPath()
      g.arc(ix, iy, ir * 0.52 * f.q, 0, TAU)
      g.fill()
      g.fillStyle = '#fff'
      g.beginPath()
      g.arc(ix - ir * 0.3, iy - ir * 0.36, ir * 0.24, 0, TAU)
      g.fill()
      g.globalAlpha = 0.6
      g.beginPath()
      g.arc(ix + ir * 0.3, iy + ir * 0.32, ir * 0.1, 0, TAU)
      g.fill()
      g.globalAlpha = 1
    }
    g.fillStyle = '#2a100833'
    g.fillRect(x - rx, y - ry, rx * 2, ry * 0.22)
    const pl = (v: number, up: boolean) => {
      if (v <= 0.01) return
      const e1 = up ? y - ry + ry * 2 * v : y + ry - ry * 2 * v,
        tl = up ? sl * ry * 0.5 * (1 - v) : 0
      g.beginPath()
      g.moveTo(x - rx * 1.2, up ? y - ry * 1.3 : y + ry * 1.3)
      g.lineTo(x + rx * 1.2, up ? y - ry * 1.3 : y + ry * 1.3)
      g.lineTo(x + rx * 1.2, e1 + tl)
      g.quadraticCurveTo(x, e1 + (up ? -1 : 1) * ry * 0.28, x - rx * 1.2, e1 - tl)
      g.closePath()
      const q = g.createLinearGradient(0, y - ry, 0, y + ry)
      q.addColorStop(0, c.col[1])
      q.addColorStop(1, c.lid)
      g.fillStyle = q
      g.fill()
      g.strokeStyle = c.col[0]
      g.lineWidth = rx * 0.07
      g.stroke()
    }
    pl(lid, true)
    pl(CL(f.d, 0, 0.5) * (1 - p.lid), false)
    g.restore()
  })
  c.br.forEach((b, i) => {
    const w = (b[2] * s) / 2,
      x = X(b[0], b[1]),
      y = Y(b[1]) - f.u * w * 0.42,
      a = b[3] + (i ? -1 : 1) * f.n * 0.55
    g.save()
    g.translate(x, y)
    g.rotate(a)
    for (const [q, t, o] of [
      ['#2a140b', 0.34, 0],
      ['#4b2817', 0.24, -0.05],
      ['#7a4a2c', 0.07, -0.12],
    ] as [string, number, number][]) {
      g.strokeStyle = q
      g.lineWidth = w * t
      g.lineCap = 'round'
      g.beginPath()
      g.moveTo(-w * 0.82, w * (0.16 + o))
      g.quadraticCurveTo(0, w * (-0.24 - Math.max(0, f.u) * 0.16 + o), w * 0.82, w * (0.16 + o))
      g.stroke()
    }
    g.restore()
  })
  const [mx, my, mw, mr] = c.mo,
    w = (mw * s * f.w) / 2,
    x = X(mx, my),
    y = Y(my),
    op = Math.max(0, f.o),
    cy = -f.c * w * 0.26,
    mid = f.c * w * 0.42,
    lo = mid + op * w * 1.45
  g.save()
  g.translate(x, y + (f.c < 0 ? w * 0.12 : 0))
  g.rotate(mr)
  const wv = f.z > 0.3 ? (q: number) => Math.sin(q * 9 + T * 34) * w * 0.07 * f.z : () => 0,
    top = (q: number) => LP(cy, mid * 0.55, 1 - q * q) + wv(q),
    bot = (q: number) => LP(cy, lo, Math.pow(1 - q * q, 0.62)) + wv(q + 0.4)
  const path = () => {
    g.beginPath()
    for (let q = -1; q <= 1.001; q += 0.1) g.lineTo(q * w, top(q))
    for (let q = 1; q >= -1.001; q -= 0.1) g.lineTo(q * w, bot(q))
    g.closePath()
  }
  if (op > 0.05) {
    path()
    g.fillStyle = '#3d0f0c'
    g.fill()
    g.save()
    path()
    g.clip()
    if (f.t > 0.3) {
      g.fillStyle = '#fff8ec'
      g.beginPath()
      for (let q = -1; q <= 1.001; q += 0.1) g.lineTo(q * w, top(q) - 2)
      for (let q = 1; q >= -1.001; q -= 0.1)
        g.lineTo(q * w * 0.97, top(q) + w * 0.25 * Math.min(1, op * 3) * f.t)
      g.fill()
      if (f.z > 0.6 || f.n > 0.6) {
        g.strokeStyle = '#c9b8a6'
        g.lineWidth = 2
        g.beginPath()
        for (let q = -0.75; q <= 0.76; q += 0.25) {
          g.moveTo(q * w, top(q))
          g.lineTo(q * w, top(q) + w * 0.3)
        }
        g.stroke()
      }
    }
    g.fillStyle = '#d9694f'
    g.beginPath()
    g.ellipse(0, bot(0) + w * 0.08, w * 0.5, w * 0.34 * Math.min(1, op * 1.6), 0, 0, TAU)
    g.fill()
    g.restore()
    path()
    g.strokeStyle = '#5a2413'
    g.lineWidth = w * 0.07
    g.lineJoin = 'round'
    g.stroke()
  } else {
    g.strokeStyle = '#5a2413'
    g.lineWidth = w * 0.1
    g.lineCap = 'round'
    g.beginPath()
    for (let q = -1; q <= 1.001; q += 0.1) g.lineTo(q * w, LP(cy, mid, 1 - q * q) + wv(q))
    g.stroke()
    g.strokeStyle = c.col[2]
    g.globalAlpha = 0.5
    g.lineWidth = w * 0.05
    g.beginPath()
    for (let q = -0.6; q <= 0.61; q += 0.1) g.lineTo(q * w, LP(cy, mid, 1 - q * q) + w * 0.13)
    g.stroke()
    g.globalAlpha = 1
  }
  g.restore()
  if (f.u > 0.6 && f.n < -0.1) {
    const q = (T * 1.3) % 1
    g.globalAlpha = 1 - q
    g.fillStyle = '#7fd0f2'
    g.strokeStyle = '#3b93bd'
    g.lineWidth = 2
    const e = c.eye[0],
      a = X(e[0], e[1]) - e[2] * s * 1.75,
      b = Y(e[1]) - 30 + q * 70
    g.beginPath()
    g.moveTo(a, b - 17)
    g.quadraticCurveTo(a + 15, b + 8, a, b + 11)
    g.quadraticCurveTo(a - 15, b + 8, a, b - 17)
    g.fill()
    g.stroke()
    g.globalAlpha = 1
  }
}
/** Stands and waves with both hands over its head. */
export const tease = (k: RunnerKey, t: number): Pose => {
  const c = CH[k]
  const b = Math.sin(t * 3.2)
  const q = Math.sin(t * 13) * 22
  return {
    x: 0,
    y: -c.leg * 0.94 - c.lr[1] * 0.4 + b * 3,
    r: Math.sin(t * 1.6) * 0.02 + Math.sin(t * 6.5) * 0.09,
    sx: 1 + b * 0.012,
    sy: 1 - b * 0.014,
    bend: -0.05 * Math.sin(t * 1.6),
    feet: [
      [c.hip[0] * 0.75, 0, 0],
      [c.hip[1] * 0.85, 0, 0],
    ],
    hands: [
      [-62, -52 + q, 0, 1, 0, 1],
      [62, -52 - q, 0, 1, 0, -1],
    ],
    lid: blink(t),
    air: 0,
  }
}

export const drawRunner = (g: Ctx, k: RunnerKey, p: Pose) => {
  const c = CH[k],
    C = Math.cos(p.r),
    S = Math.sin(p.r),
    W = (x: number, y: number): Pair => {
      x *= p.sx
      y *= p.sy
      return [p.x + x * C - y * S, p.y + x * S + y * C]
    }
  if (!c.img) return
  g.save()
  const leg = (i: 0 | 1) => {
    const [h0, h1] = W(c.hip[i], -16),
      f = p.feet[i],
      J = ik(h0, h1, f[0], f[1] - c.lr[1], c.leg / 2, 1)
    tube(g, c, h0, h1, J, c.lr[0], c.lr[1])
    foot(g, c, J.x, J.y, f[2])
  }
  const arm = (i: 0 | 1) => {
    const y = c.sh[i][1],
      b = p.bend * (y / 300) * (y / 300) * 300,
      [a0, a1] = W(c.sh[i][0] + b, y),
      h = p.hands[i],
      J = ik(a0, a1, h[4] ? h[0] : a0 + h[0], h[4] ? h[1] : a1 + h[1], c.arm / 2, h[5] || -1)
    tube(g, c, a0, a1, J, c.ar[0], c.ar[1])
    hand(g, c, J.x, J.y, Math.atan2(J.y - J.jy, J.x - J.jx) + (h[2] || 0), Boolean(h[3]))
  }
  leg(1)
  if (!p.front2) arm(1)
  leg(0)
  g.save()
  g.translate(p.x, p.y)
  g.rotate(p.r)
  g.scale(p.sx, p.sy)
  const im = c.img,
    iw = im.width,
    ih = im.height,
    N = 64,
    s = c.s / 2,
    bt = c.c[1] * 2
  for (let i = 0; i < N; i++) {
    const y0 = Math.floor((i * ih) / N),
      y1 = Math.min(ih, Math.ceil(((i + 1) * ih) / N) + 1),
      m = (((y0 + y1) / 2 - bt) * s) / 300,
      o = p.bend * m * m * 300
    g.drawImage(im, 0, y0, iw, y1 - y0, -c.c[0] * c.s + o, (y0 - bt) * s, iw * s, (y1 - y0) * s)
  }
  face(g, c, p)
  g.restore()
  arm(0)
  if (p.front2) arm(1)
  if (p.star) {
    g.fillStyle = '#fac83a'
    g.strokeStyle = '#a97500'
    g.lineWidth = 3
    const [u, v] = W(0, -330)
    for (let i = 0; i < 4; i++) {
      const a = p.star * 5 + (i * TAU) / 4,
        x = u + Math.cos(a) * 95,
        y = v + Math.sin(a) * 26
      g.beginPath()
      for (let j = 0; j < 10; j++) {
        const q = (j * TAU) / 10 - 1.57,
          R = j % 2 ? 8 : 18
        g.lineTo(x + Math.cos(q) * R, y + Math.sin(q) * R)
      }
      g.closePath()
      g.fill()
      g.stroke()
    }
  }
  g.restore()
}
export const shadow = (g: Ctx, x: number, w: number, h: number) => {
  const q = CL(1 - h / 320, 0.25, 1)
  g.save()
  g.translate(x, 6)
  g.scale(1, 0.16)
  const d = g.createRadialGradient(0, 0, 0, 0, 0, w * q)
  d.addColorStop(0, `rgba(20,10,0,${0.5 * q})`)
  d.addColorStop(1, 'rgba(20,10,0,0)')
  g.fillStyle = d
  g.beginPath()
  g.arc(0, 0, w * q, 0, TAU)
  g.fill()
  g.restore()
}
function blink(t: number): number {
  const u = t % 3.1
  return u < 0.16 ? 1 - Math.abs(u - 0.08) / 0.08 : 0
}
/** Gaits: step length, share of it on the ground, steps per second, lift, hips, bob, flight, lean. */
const GA = {
  walk: { L: 88, s: 0.6, f: 1.25, up: 30, hip: 0.95, bob: 7, fly: 0, lean: 0.05 },
  jog: { L: 104, s: 0.44, f: 1.95, up: 52, hip: 0.9, bob: 9, fly: 16, lean: 0.12 },
  run: { L: 122, s: 0.36, f: 2.45, up: 66, hip: 0.88, bob: 10, fly: 30, lean: 0.19 },
}
/** Units per second at which the feet do not slide. */
export const speed = (m: Gait) => (GA[m].L * GA[m].f) / GA[m].s
export const loco = (k: RunnerKey, t: number, m: Gait): Pose & { ph: number } => {
  const c = CH[k],
    G = GA[m],
    ph = (t * G.f) % 1,
    run = m !== 'walk'
  const ft = (i: 0 | 1): [number, number, number] => {
    const p = (ph + (i ? 0.5 : 0)) % 1
    let x: number, y: number, a: number
    if (p < G.s) {
      const u = p / G.s
      x = G.L * (0.5 - u)
      a = u < 0.18 ? LP(-0.35, 0, u / 0.18) : u > 0.7 ? LP(0, 0.75, (u - 0.7) / 0.3) : 0
      y = u > 0.7 ? (-14 * (u - 0.7)) / 0.3 : 0
    } else {
      const u = (p - G.s) / (1 - G.s)
      x = LP(-0.5, 0.5, SM(u)) * G.L - (run ? 34 * Math.sin(Math.PI * u) * (1 - u) : 0)
      y = -G.up * Math.sin(Math.PI * Math.pow(u, 0.8)) - 14 * (1 - u)
      a = LP(run ? 1.25 : 0.75, -0.35, SM(u))
    }
    return [x + c.hip[i] * 0.45, y, a]
  }
  const b = Math.cos(TAU * 2 * (ph - G.s / 2)),
    hp = c.leg * G.hip - b * G.bob + (G.fly ? G.fly * (0.5 - 0.5 * b) : 0),
    sq = 1 - b * (run ? 0.045 : 0.022),
    sw = Math.cos(TAU * ph)
  const ar = (i: 0 | 1): HandPose => {
    const q = i ? sw : -sw
    return run
      ? [8 + q * 50, 62 - Math.max(0, q) * 44 - Math.max(0, -q) * 12, 0, 0]
      : [6 + q * 40, 92 - Math.abs(q) * 12, 0, 0]
  }
  return {
    x: 0,
    y: -hp - c.lr[1] * 0.4,
    r: G.lean + Math.sin(TAU * ph) * (run ? 0.035 : 0.045),
    sx: 2 - sq,
    sy: sq,
    bend: -(run ? 0.16 : 0.05) - Math.sin(TAU * 2 * ph + 0.9) * (run ? 0.07 : 0.03),
    feet: [ft(0), ft(1)],
    hands: [ar(0), ar(1)],
    lid: blink(t),
    air: Math.max(0, hp - c.leg),
    ph,
  }
}
/** Hit, flies back, lands, bounces, sees stars; t in seconds since the hit, T the clock. */
export const fall = (k: RunnerKey, t: number, T: number): Pose => {
  const c = CH[k],
    rot = KF(t, [
      [0, 0.1],
      [0.1, -0.35],
      [0.5, -1.62],
      [0.68, -1.42],
      [0.86, -1.56],
      [2.1, -1.5],
      [2.35, -1.7],
      [2.75, 0.16],
      [2.95, -0.06],
      [3.15, 0],
    ])
  const hgt =
      t < 0.5
        ? 190 * Math.sin(Math.PI * CL(t / 0.52, 0, 1))
        : t < 0.86
          ? 46 * Math.sin(Math.PI * CL((t - 0.52) / 0.32, 0, 1))
          : t > 2.35 && t < 2.8
            ? 70 * Math.sin((Math.PI * (t - 2.35)) / 0.45)
            : 0,
    ly = CL(Math.abs(rot) / 1.55, 0, 1),
    half = LP(150, c.wd, ly)
  const cy = -LP(c.leg * 0.95 + 150, half, ly) - hgt,
    im =
      Math.exp(-((t - 0.53) ** 2) / 0.0016) +
      0.5 * Math.exp(-((t - 0.86) ** 2) / 0.002) +
      0.6 * Math.exp(-((t - 2.83) ** 2) / 0.003),
    sx = 1 + (ly > 0.5 ? -0.2 : 0.14) * im,
    sy = 1 + (ly > 0.5 ? 0.1 : -0.16) * im,
    C = Math.cos(rot),
    S = Math.sin(rot),
    hxx = -S * 150 * sy,
    hy = C * 150 * sy
  const wig = t < 2.2 ? 1 : 0,
    fl = t < 0.55 ? 1 : 0.45,
    ft = (i: 0 | 1): [number, number, number] => {
      const st = CL((t - 2.5) / 0.3, 0, 1),
        a = rot + Math.sin(T * (t < 0.6 ? 17 : 7) + i * 2.4) * 0.55 * fl * wig,
        bx = hxx + c.hip[i] * C - Math.sin(a) * c.leg * 0.9,
        by = cy + hy + c.hip[i] * S + Math.cos(a) * c.leg * 0.9 + c.lr[1]
      return [LP(bx, c.hip[i] * 0.7, st), Math.min(0, LP(by, 0, st)), LP(a * 0.9, 0, st)]
    }
  const hd = (i: 0 | 1): HandPose => {
    const st = CL((t - 2.5) / 0.4, 0, 1),
      q = Math.sin(T * (t < 0.6 ? 19 : 5) + i * 2)
    return [
      LP((i ? 60 : -60) * C + S * (40 + q * 34) * fl * 1.6, i ? 34 : -30, st),
      Math.min(
        LP((i ? 60 : -60) * S - C * (40 + q * 34) * fl * 1.6, 74, st),
        LP(ly > 0.6 ? c.wd * (i ? 1.1 : 0.2) : 200, 200, st),
      ),
      0,
      t < 2.4,
    ]
  }
  return {
    x:
      hxx -
      60 *
        KF(t, [
          [0, 0],
          [0.5, 1],
          [3, 1],
        ]),
    y: cy + hy,
    r: rot,
    sx,
    sy,
    bend: KF(t, [
      [0, -0.1],
      [0.1, 0.35],
      [0.5, -0.3],
      [0.7, 0.15],
      [1, 0],
      [2.4, 0.2],
      [2.8, -0.2],
      [3.1, 0],
    ]),
    feet: [ft(0), ft(1)].map((f): [number, number, number] => [
      f[0] -
        60 *
          KF(t, [
            [0, 0],
            [0.5, 1],
            [3, 1],
          ]),
      f[1],
      f[2],
    ]),
    hands: [hd(0), hd(1)],
    lid: 0,
    air: hgt,
    star: t > 0.55 && t < 3.2 ? T : 0,
  }
}
let carPicture: HTMLImageElement | null = null
const CAR_SVG =
  'data:image/svg+xml,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="1040" height="420" viewBox="0 0 520 210"><defs><linearGradient id="b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe694"/><stop offset=".22" stop-color="#fbcb3f"/><stop offset=".62" stop-color="#eeb021"/><stop offset="1" stop-color="#a06a08"/></linearGradient><linearGradient id="c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".45" stop-color="#b9c4c8"/><stop offset=".55" stop-color="#6d7a80"/><stop offset="1" stop-color="#dfe6e8"/></linearGradient><radialGradient id="l"><stop offset="0" stop-color="#fffbe4"/><stop offset=".6" stop-color="#ffe9a0"/><stop offset="1" stop-color="#b98c2c"/></radialGradient><linearGradient id="d" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a2317"/><stop offset="1" stop-color="#170d08"/></linearGradient><filter id="s"><feGaussianBlur stdDeviation="5"/></filter></defs><path d="M30 172h460v14q0 6-8 6H40q-10 0-10-8z" fill="#1c1512"/><path d="M16 150c-2-34 10-52 46-56 20-3 40-2 62 0l196 0c66 1 128 12 156 34 16 13 20 26 20 42q0 14-14 14H34q-16 0-18-34z" fill="url(#b)"/><path d="M38 108c60-14 210-6 284-6 60 0 110 10 140 28" stroke="#fff" stroke-opacity=".75" stroke-width="9" fill="none" stroke-linecap="round" filter="url(#s)"/><path d="M22 150q230 14 470 0v20H26z" fill="#7d5206" opacity=".28"/><path d="M322 96q-2 50-14 82M140 95q-4 44 2 82" stroke="#8b5d09" stroke-width="2.5" fill="none"/><rect x="156" y="116" width="34" height="8" rx="4" fill="url(#c)"/><path d="M68 190a52 52 0 0 1 104 0zM352 190a52 52 0 0 1 104 0z" fill="url(#d)"/><path d="M8 160h34v16H16q-10 0-8-16zM470 158h40q8 16-6 20h-34z" fill="url(#c)"/><ellipse cx="481" cy="138" rx="13" ry="17" fill="url(#l)" stroke="#8a969b" stroke-width="3"/><rect x="14" y="126" width="12" height="20" rx="5" fill="#f08a3c"/><path d="M120 92q96-8 206 2l-4 8q-104-8-198 0z" fill="#3a2317"/></svg>`,
  )
const wheel = (g: Ctx, x: number, y: number, r: number, a: number) => {
  let d = g.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.2, x, y, r)
  d.addColorStop(0, '#4a4f52')
  d.addColorStop(0.75, '#1d2022')
  d.addColorStop(1, '#08090a')
  g.fillStyle = d
  g.beginPath()
  g.arc(x, y, r, 0, TAU)
  g.fill()
  g.save()
  g.translate(x, y)
  g.rotate(a)
  d = g.createLinearGradient(-r, -r, r, r)
  d.addColorStop(0, '#fff')
  d.addColorStop(0.5, '#9fb0b5')
  d.addColorStop(1, '#e9eff0')
  g.fillStyle = '#2b3235'
  g.beginPath()
  g.arc(0, 0, r * 0.62, 0, TAU)
  g.fill()
  g.fillStyle = d
  for (let i = 0; i < 5; i++) {
    g.rotate(TAU / 5)
    g.beginPath()
    g.moveTo(-r * 0.13, 0)
    g.lineTo(-r * 0.09, -r * 0.6)
    g.lineTo(r * 0.09, -r * 0.6)
    g.lineTo(r * 0.13, 0)
    g.fill()
  }
  g.beginPath()
  g.arc(0, 0, r * 0.2, 0, TAU)
  g.fill()
  g.restore()
  g.strokeStyle = '#c4cfd2'
  g.lineWidth = r * 0.07
  g.beginPath()
  g.arc(x, y, r * 0.62, 0, TAU)
  g.stroke()
}
const rider = (k: RunnerKey, T: number, i: number, br: number, drv: boolean): Pose => {
  const c = CH[k],
    b = Math.sin(T * 9 + i * 1.3),
    q = Math.sin(T * 3.1 + i)
  return {
    x: 0,
    y: 0,
    r: -0.06 + br * 0.32 + q * 0.025,
    sx: 1 - b * 0.012,
    sy: 1 + b * 0.016,
    bend: -0.1 + br * 0.5 + Math.sin(T * 9 + i * 1.3 - 1) * 0.05,
    feet: [
      [c.hip[0], 70, 0],
      [c.hip[1], 70, 0],
    ],
    hands: drv
      ? [
          [-96, -34 + b * 3, 0, 0, 1, 1],
          [204, -122 - Math.sin(T * 2.2) * 20, 0, 0, 1, 1],
        ]
      : [
          [-58 + q * 12, -96 + Math.sin(T * 11) * 20, 0, 1, 0, 1],
          [62 + q * 10, -92 + Math.cos(T * 11) * 20, 0, 1],
        ],
    lid: blink(T + i * 1.1),
    air: 0,
    front2: 1,
  }
}
export interface CarState {
  T: number
  /** Turn of the wheels. */
  a: number
  pitch: number
  /** 1 while it brakes. */
  br: number
  /** In the back, and at the wheel. */
  who: [RunnerKey, RunnerKey]
  /** They fell out. */
  out?: boolean
  f: Face[]
}
export const drawCar = (g: Ctx, o: CarState) => {
  if (!carPicture) return
  const j = o.br > 0.02 ? 0 : Math.sin(o.T * 9) * 2.2 + Math.sin(o.T * 23) * 1
  shadow(g, 0, 330, 0)
  g.save()
  g.rotate(o.pitch)
  g.translate(-260, -228 + j)
  g.fillStyle = '#4a2c1b'
  for (const x of [92, 214]) {
    g.beginPath()
    g.roundRect(x, 34, 26, 70, 10)
    g.fill()
  }
  if (!o.out)
    o.who.forEach((k, i) => {
      g.save()
      g.translate([148, 262][i], 112)
      g.scale(0.56, 0.56)
      if (i === 1) {
        g.strokeStyle = '#14110f'
        g.lineWidth = 15
        g.lineCap = 'round'
        g.beginPath()
        g.ellipse(206, -108, 13, 44, 0.32, 0, TAU)
        g.stroke()
        g.beginPath()
        g.moveTo(212, -90)
        g.lineTo(250, 0)
        g.stroke()
      }
      drawRunner(g, k, { ...rider(k, o.T, i, o.br, i === 1), f: o.f[i] })
      g.restore()
    })
  g.fillStyle = 'rgba(190,226,236,.28)'
  g.strokeStyle = '#c9d3d6'
  g.lineWidth = 6
  g.beginPath()
  g.moveTo(352, 98)
  g.lineTo(326, 18)
  g.stroke()
  g.drawImage(carPicture, 0, 0, 520, 210)
  g.restore()
  g.save()
  g.rotate(o.pitch * 0.35)
  wheel(g, -140, -38, 42, o.a)
  wheel(g, 144, -38, 42, o.a)
  g.restore()
}
