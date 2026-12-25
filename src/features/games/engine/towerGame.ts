/**
 * Food Tower: tap to drop the swinging layer on the tower. One canvas, no
 * libraries. Every drawing is made once and reused, and the sharpness goes down
 * by itself on a slow phone, so it stays smooth. It knows nothing of React or
 * the server: what happens is told through `hooks`.
 */
import {
  EXTRA,
  LAYERS,
  RX,
  RY,
  TAU,
  ell,
  makeCanvas,
  paintLayer,
  reseed,
  rnd,
  type G,
} from './food'
import { LIVES, LOOKS } from './levels'
import { gameSound as sfx } from './sound'
import type { GameKey, SafePoint } from '../types'

export interface TowerHooks {
  onHud: (layers: number, lives: number) => void
  /** Every frame of a melting or timed game: how much is left (0 to 1), and the seconds. */
  onMeter: (left: number, seconds: number | null) => void
  /** A flag was reached; its coins stay. */
  onSafe: (point: SafePoint) => void
  /** Won or lost: decided, the tower is still moving. */
  onEnd: (won: boolean, layers: number) => void
  /** The candles wait for a tap. */
  onCandles: () => void
  /** The last movement is over: time for the result. */
  onRest: () => void
}

export interface TowerGame {
  start: () => void
  /** A tap: drop the layer, or light a candle. */
  tap: () => void
  /** Height of the panel over the bottom of the picture, so the tower stands above it. */
  setSheet: (px: number) => void
  destroy: () => void
}

interface Layer {
  t: string
  h: number
  x: number
  /** Squash and its speed. */
  s: number
  v: number
  y: number
  dx: number
  /** Sliding to here. */
  tx?: number
  slip?: boolean
  gold?: boolean
  flag?: number
}
interface Piece {
  t: string
  h: number
  x: number
  y: number
  vx: number
  vy: number
  r: number
  w: number
  sq: number
  gold: boolean
  live: boolean
  crown?: boolean
}
interface Bit {
  x: number
  y: number
  vx: number
  vy: number
  r: number
  c: string
  l: number
  sq: boolean
}
interface Pop {
  t: string
  x: number
  y: number
  a: number
  c: string
}
interface Crow {
  x: number
  y: number
  t: number
  d: number
  v: number
  away: boolean
  got?: string
}
interface Sprite {
  c: HTMLCanvasElement
  w: number
  h: number
  ox: number
  oy: number
}

const PARTY = ['#e23744', '#fff', '#ffc93c', '#2f8f3a', '#ff8a3c']
const DRIP: Record<string, string> = {
  i_straw: '#ff8fab',
  i_mango: '#ffbd3d',
  i_choc: '#7a4527',
  i_mint: '#9fe3b8',
  i_van: '#ffeec6',
}
const INK = '#3a0f1a'
const YELLOW = '#ffe27a'
/** How far off the middle a layer may land, and what counts as perfect. */
const REACH = 52
const REACH_SLIPPERY = 25
const PERFECT = 10
/** The held layer hangs this high and swings this wide. */
const HANG = 200
const SWING = 112

const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const mix = (a: number[], b: number[], t: number) =>
  `rgb(${a.map((v, i) => Math.round(lerp(v, b[i], t))).join(',')})`

export function createTowerGame(
  canvas: HTMLCanvasElement,
  game: GameKey,
  { goal, safe }: { goal: number; safe: SafePoint[] },
  hooks: TowerHooks,
  calm: boolean,
): TowerGame {
  const x = canvas.getContext('2d', { alpha: false })!
  const look = LOOKS[game]
  const font = getComputedStyle(canvas).fontFamily
  const maxSharp = Math.min(2, window.devicePixelRatio || 1)
  let q = maxSharp
  let W = 1
  let H = 1
  let K = 1

  /* ---- drawings made once ---- */
  let sprites: Record<string, Sprite> = {}
  let town: HTMLCanvasElement | null = null
  let cloud: HTMLCanvasElement | null = null

  function sprite(name: string): Sprite {
    if (sprites[name]) return sprites[name]
    reseed()
    const h = LAYERS[name]
    const extra = EXTRA[name] ?? 0
    const w = 2 * RX + 44
    const full = h + RY + extra + 66
    const [c, g] = makeCanvas(w, full, K * q)
    g.translate(w / 2, h + RY + extra + 8)
    paintLayer(g, name)
    return (sprites[name] = { c, w, h: full, ox: w / 2, oy: h + RY + extra + 8 })
  }

  /** The golden copy of a piece. */
  function golden(name: string): Sprite {
    const key = `gold:${name}`
    if (sprites[key]) return sprites[key]
    const s = sprite(name)
    const c = document.createElement('canvas')
    c.width = s.c.width
    c.height = s.c.height
    const g = c.getContext('2d')!
    g.drawImage(s.c, 0, 0)
    g.globalCompositeOperation = 'source-atop'
    const l = g.createLinearGradient(0, 0, c.width, c.height)
    l.addColorStop(0, 'rgba(255,214,60,.75)')
    l.addColorStop(0.5, 'rgba(255,246,190,.8)')
    l.addColorStop(1, 'rgba(240,160,20,.75)')
    g.fillStyle = l
    g.fillRect(0, 0, c.width, c.height)
    return (sprites[key] = { ...s, c })
  }

  const put = (name: string, X: number, Y: number, gold = false) => {
    const s = gold ? golden(name) : sprite(name)
    x.drawImage(s.c, X - s.ox, Y - s.oy, s.w, s.h)
  }

  function street(): HTMLCanvasElement {
    if (town) return town
    const [c, g] = makeCanvas(720, 300, Math.min(K * q, 2))
    let X = 0
    for (let i = 0; X < 720; i++) {
      const w = [120, 100, 140, 110, 130, 120][i % 6]
      const h = [210, 160, 240, 180, 265, 195][i % 6]
      g.fillStyle = look.town[i % look.town.length]
      g.fillRect(X, 300 - h, w, h)
      g.fillStyle = 'rgba(58,15,26,.18)'
      g.fillRect(X + w - 12, 300 - h, 12, h)
      g.fillRect(X, 300 - h, w, 8)
      for (let y = 300 - h + 24; y < 190; y += 42)
        for (let k = 0; k < 3; k++) {
          g.fillStyle = (k + i + y) % 3 ? '#ffe08a' : look.dark
          g.beginPath()
          g.roundRect(X + 14 + (k * (w - 40)) / 2.6, y, 20, 26, [10, 10, 2, 2])
          g.fill()
        }
      g.fillStyle = look.dark
      g.fillRect(X + 10, 228, w - 20, 72)
      g.fillStyle = '#ffd76b'
      g.fillRect(X + 18, 246, w - 36, 40)
      const s = (w - 4) / 6
      for (let k = 0; k < 6; k++) {
        g.fillStyle = k % 2 ? '#fff' : look.awnings[i % 2]
        g.beginPath()
        g.moveTo(X + 2 + k * s, 212)
        g.lineTo(X + 2 + (k + 1) * s, 212)
        g.lineTo(X + 2 + (k + 1) * s, 234)
        g.arc(X + 2 + (k + 0.5) * s, 234, s / 2, 0, Math.PI)
        g.fill()
      }
      X += w
    }
    if (look.flags)
      for (let k = 0; k < 4; k++) {
        const a = k * 180
        g.strokeStyle = '#fff'
        g.lineWidth = 2
        g.beginPath()
        g.moveTo(a, 70)
        g.quadraticCurveTo(a + 90, 128, a + 180, 70)
        g.stroke()
        for (let j = 0; j < 8; j++) {
          const t = (j + 0.5) / 8
          const Y = 70 * (1 - t) ** 2 + 256 * t * (1 - t) + 70 * t * t
          g.fillStyle = ['#ffc93c', '#e23744', '#fff', '#1fa6a0'][j % 4]
          g.beginPath()
          g.moveTo(a + t * 180 - 9, Y)
          g.lineTo(a + t * 180 + 9, Y)
          g.lineTo(a + t * 180, Y + 20)
          g.fill()
        }
      }
    return (town = c)
  }

  function resize() {
    const w = canvas.clientWidth
    const h = canvas.clientHeight
    if (!w || !h) return
    W = w
    H = h
    K = Math.min(W / 360, H / 640)
    canvas.width = Math.round(W * q)
    canvas.height = Math.round(H * q)
    sprites = {}
    town = null
    const [c, g] = makeCanvas(170, 80, Math.min(K * q, 2))
    for (const [a, b, r] of [
      [45, 50, 28],
      [80, 36, 34],
      [118, 48, 28],
      [80, 56, 24],
    ])
      ell(g, a, b, r, r * 0.8, '#fff')
    g.clearRect(0, 64, 170, 20)
    cloud = c
  }

  /* ---- the game ---- */
  let mode: 'show' | 'play' | 'end' = 'show'
  let L: Layer[] = []
  let held: { t: string; h: number; x: number; y: number; gold: boolean } | null = null
  let fall: Piece[] = []
  let bits: Bit[] = []
  let pops: Pop[] = []
  let crow: Crow | null = null
  let n = 0
  let lives = LIVES
  let combo = 0
  let phase = 0
  let T = 0
  let cam = { x: 0, y: 0, z: 1 }
  let tongs = { x: 0, y: 0, h: 0 }
  let shake = 0
  let topY = 0
  let sway = 0
  let opening = 0
  let blink = 2
  let melt = 0
  let lit = -1
  let litWait = 0
  let wait = 0
  let clock = 0
  let second = 0
  let safeLayers = 1
  let won = false
  let sheet = 0
  let sky = 0
  let timers: number[] = []

  const later = (fn: () => void, ms: number) => timers.push(window.setTimeout(fn, ms))
  const layer = (t: string, X = 0): Layer => ({ t, h: LAYERS[t], x: X, s: 0, v: 0, y: 0, dx: 0 })
  const top = () => L[L.length - 1]
  const gap = () => (held ? held.x - (top().x + top().dx) : 0)
  const say = (t: string, X: number, Y: number, c = '#fff') => pops.push({ t, x: X, y: Y, a: 1, c })
  /** The first two scoops last longer, to learn on. */
  const meltTime = () => (n < 2 ? 6.5 : 4.2)
  const melted = () => (look.melts ? Math.min(1, melt / meltTime()) : 0)

  /** A finished tower to look at before the game. */
  function display() {
    mode = 'show'
    L = [look.base, ...look.order.slice(0, 5), look.crown].map((t) => layer(t))
    cam = { x: 0, y: 60, z: 0.7 }
  }

  function start() {
    timers.forEach(clearTimeout)
    timers = []
    mode = 'play'
    L = [layer(look.base)]
    fall = []
    bits = []
    pops = []
    crow = null
    n = 0
    lives = LIVES
    combo = 0
    lit = -1
    wait = 0
    clock = look.time ?? 0
    safeLayers = 1
    won = false
    cam = { x: 0, y: 20, z: 1 }
    tongs = { x: 0, y: HANG, h: 20 }
    grab(true)
    hooks.onHud(0, lives)
  }

  /** The next layer comes in the tongs. */
  function grab(first = false) {
    const t = look.order[n % look.order.length]
    const gold = look.gold.includes(n)
    held = { t, h: LAYERS[t], x: -SWING, y: topY + HANG, gold }
    if (gold) say('Sone ki layer! 2 ginegi', cam.x, topY + 100, YELLOW)
    if (look.crow.includes(n)) {
      crow = { x: -260, y: topY + 104, t: 0, d: 1, v: 0, away: false }
      sfx.caw()
      say('Kauwa! Bachke', cam.x, topY + 140)
    } else if (crow) crow.away = true
    phase = first || Math.random() < 0.5 ? -Math.PI / 2 : Math.PI / 2
    opening = 0
    melt = 0
  }

  function drop(byItself = false) {
    if (mode !== 'play' || !held || opening) return
    // The very first tap far off the middle is only told, not lost.
    if (!n && !byItself && Math.abs(gap()) > 46) {
      sfx.tap()
      pops = []
      say('Beech mein aane do', cam.x, topY + 90)
      return
    }
    fall.push({ ...held, vy: 0, vx: 0, r: 0, w: 0, sq: melted(), live: true })
    held = null
    opening = 0.35
    sfx.drop()
  }

  function crumbs(X: number, Y: number, count: number, colors: string[], power = 1) {
    const many = q < 1.5 ? count / 2 : count
    for (let i = 0; i < many && bits.length < 90; i++) {
      const a = Math.random() * TAU
      const v = 60 + Math.random() * 190 * power
      bits.push({
        x: X + (Math.random() - 0.5) * RX * 1.5,
        y: Y,
        vx: Math.cos(a) * v,
        vy: Math.abs(Math.sin(a)) * v * 1.2,
        r: 2 + Math.random() * 3.5,
        c: colors[i % colors.length],
        l: 0.9 + Math.random() * 0.7,
        sq: power > 1,
      })
    }
  }

  function land(f: Piece) {
    const t = top()
    const off = f.x - (t.x + t.dx)
    const wide = look.rx / RX
    const slid = Boolean(t.slip) && Math.abs(off) > REACH_SLIPPERY * wide
    if (slid || Math.abs(off) > REACH * wide * (1 - Math.min(0.2, n * 0.014))) {
      if (slid) say('Chikna tha, phisal gaya!', cam.x, topY + 70, YELLOW)
      const near = Math.abs(off) < 140
      f.live = false
      f.vx = near ? Math.sign(off) * 130 : 0
      if (near) f.vy = 170
      f.w = Math.sign(off) * (near ? 4 : 1.5)
      if (near) {
        t.v += 2
        crumbs(f.x, f.y, 8, look.crumbs)
      }
      if (f.gold) {
        combo = 0
        sfx.miss()
        say('Sona gaya, dil bacha', cam.x, topY + 110)
        grab()
      } else hurt(slid ? '' : 'Phisal gaya!')
      return
    }

    const perfect = Math.abs(off) <= PERFECT
    const was = n
    const l = layer(f.t, t.x + (perfect ? 0 : off))
    if (t.slip && !perfect) l.tx = t.x + off * 1.7
    l.gold = f.gold
    L.push(l)
    fall.splice(fall.indexOf(f), 1)
    n = Math.min(goal, n + (f.gold ? 2 : 1))
    const passed = (at: number) => at > was && at <= n
    if (look.slip.some(passed) && n < goal) {
      l.slip = true
      later(() => mode === 'play' && say(look.slipName, cam.x, topY + 118, YELLOW), 350)
    }
    if (perfect && look.time) clock += 1

    let push = perfect ? 6.5 : 5
    for (let i = L.length - 1; i > 0 && push > 0.4; i--, push *= 0.68) L[i].v += push
    if (perfect) {
      combo++
      sfx.perfect(combo)
      crumbs(l.x, topY, 16, ['#fff', '#ffc93c', '#ffe9a8'], 1.3)
      say(combo > 2 ? `Lajawab! ×${combo}` : 'Perfect!', l.x, topY + 72)
      if (combo % 4 === 0 && lives < LIVES) {
        lives++
        say('1 dil wapas', l.x, topY + 112, '#ffd9de')
      }
    } else {
      combo = 0
      sfx.land()
      crumbs(l.x, topY, 8, look.crumbs)
    }
    hooks.onHud(n, lives)

    const flag = safe.find((s) => passed(s.at))
    if (n >= goal) {
      sfx.goal()
      finish(true)
    } else if (flag) {
      safeLayers = L.length
      l.flag = flag.at
      wait = 1.7
      sfx.bell()
      crumbs(l.x, topY + 40, 60, PARTY, 2.2)
      hooks.onSafe(flag)
    } else grab()
  }

  function hurt(words: string, rest = 0) {
    lives--
    combo = 0
    if (!calm) shake = 9
    sfx.miss()
    hooks.onHud(n, lives)
    if (words) say(lives ? words : 'Oho!', cam.x, topY + 110)
    if (lives <= 0) finish(false)
    else if (rest) wait = rest
    else grab()
  }

  /** Lost: everything above the last flag comes down. */
  function collapse() {
    sfx.crash()
    if (!calm) shake = 16
    L.splice(safeLayers).forEach((l, i) => {
      const way = i % 2 ? 1 : -1
      fall.push({
        t: l.t,
        h: l.h,
        x: l.x + l.dx,
        y: l.y,
        vy: 140 + i * 36,
        vx: way * (70 + i * 22),
        r: 0,
        w: way * (2 + i * 0.35),
        sq: 0,
        gold: false,
        live: false,
      })
    })
    crumbs(top().x, topY, 24, look.crumbs, 1.3)
  }

  function finish(win: boolean) {
    won = win
    held = null
    mode = 'end'
    if (crow) crow.away = true
    hooks.onEnd(win, n)
    if (!win) later(collapse, 350)
    later(
      () => {
        fall.push({
          t: look.crown,
          h: LAYERS[look.crown],
          x: top().x,
          y: topY + 300,
          vy: 0,
          vx: 0,
          r: 0,
          w: 0,
          sq: 0,
          gold: false,
          crown: true,
          live: true,
        })
      },
      win ? 450 : 1500,
    )
    if (win && look.candles)
      later(() => {
        lit = 0
        litWait = 0
        hooks.onCandles()
      }, 1500)
    else later(hooks.onRest, win ? 1700 : 2700)
  }

  function light() {
    if (lit < 0 || lit >= 3) return
    lit++
    litWait = 0
    sfx.perfect(lit * 2)
    if (lit < 3) return
    sfx.win()
    if (!calm) crumbs(top().x, topY + 60, 70, PARTY, 2.4)
    later(hooks.onRest, 1500)
  }

  /* ---- one step ---- */
  function step(dt: number) {
    T += dt
    let y = 0
    for (const l of L) {
      l.v += (-420 * l.s - 15 * l.v) * dt
      l.s = Math.max(-0.2, Math.min(0.45, l.s + l.v * dt))
      l.y = y
      y += l.h * (1 - l.s)
      if (l.tx !== undefined) l.x = lerp(l.x, l.tx, 1 - Math.exp(-5 * dt))
    }
    topY = y
    const tip = top()
    const lean =
      calm || mode === 'show'
        ? 0
        : Math.min(26, (Math.max(0, L.length - 4) * 0.9 + Math.abs(tip.x) * 0.08) * look.sway)
    sway = lerp(sway, mode === 'play' ? lean : lean * 0.4, 1 - Math.exp(-2 * dt))
    const now = Math.sin(T * 1.7) * sway
    for (const l of L) l.dx = now * (l.y / (topY || 1))
    opening = Math.max(0, opening - dt)

    if (mode === 'play') stepPlay(dt)
    else stepView(dt, tip)
    if (crow) stepCrow(dt, crow)

    for (let i = fall.length - 1; i >= 0; i--) {
      const f = fall[i]
      f.vy -= 2300 * dt
      f.y += f.vy * dt
      f.x += f.vx * dt
      f.r += f.w * dt
      if (f.live && f.y <= topY) {
        f.y = topY
        if (f.crown) {
          fall.splice(i, 1)
          L.push(layer(f.t, top().x))
          let push = 6
          for (let k = L.length - 1; k > 0 && push > 0.4; k--, push *= 0.75) L[k].v += push
          sfx.land()
          if (won && !calm && !look.candles) crumbs(tip.x, topY + 50, 60, PARTY, 2.4)
        } else land(f)
      } else if (f.y < cam.y - 900) fall.splice(i, 1)
    }
    bits = bits.filter((b) => {
      b.vy -= (b.sq ? 380 : 620) * dt
      b.x += b.vx * dt
      b.y += b.vy * dt
      return (b.l -= dt) > 0
    })
    pops = pops.filter((p) => {
      p.y += 46 * dt
      return (p.a -= dt * 1.1) > 0
    })
    shake = Math.max(0, shake - 30 * dt)
    blink -= dt
    if (blink < -0.12) blink = 2 + Math.random() * 2.5
  }

  function stepPlay(dt: number) {
    if (wait > 0) {
      wait -= dt
      if (wait <= 0) grab()
    }
    if (look.time && wait <= 0 && n) {
      clock = Math.max(0, clock - dt)
      const s = Math.ceil(clock)
      if (s !== second) {
        second = s
        if (s <= 10 && s > 0) sfx.tick()
      }
      if (clock <= 0) {
        say('Time khatam!', cam.x, topY + 110)
        finish(false)
      }
    }
    if (held) {
      const swing = n < 2 ? 4.2 : Math.max(1.25, look.pace - n * 0.08) * (held.gold ? 0.78 : 1)
      phase += (dt * TAU) / swing
      held.x = cam.x + Math.sin(phase) * SWING
      held.y = topY + HANG + Math.cos(phase * 2) * 6
      if (look.melts) {
        melt += dt
        if (Math.random() < dt * 9 * melted())
          bits.push({
            x: held.x + (Math.random() - 0.5) * 90,
            y: held.y - 6,
            vx: 0,
            vy: -30,
            r: 3 + Math.random() * 2.5,
            c: DRIP[held.t] ?? '#fff',
            l: 0.7,
            sq: false,
          })
        if (melt >= meltTime()) drop(true)
      }
    }
    cam.x = lerp(cam.x, top().x, 1 - Math.exp(-4 * dt))
    cam.y = lerp(cam.y, topY, 1 - Math.exp(-5 * dt))
    cam.z = lerp(cam.z, 1, 1 - Math.exp(-5 * dt))
  }

  /** Before and after the game: the whole tower above the panel. */
  function stepView(dt: number, tip: Layer) {
    const crowned = tip.t === look.crown
    const floor = Math.max(H * 0.3, H - (sheet || H * 0.42) - 34)
    const tall = topY + (crowned ? 0 : LAYERS[look.crown]) + (EXTRA[look.crown] ?? 0)
    // Room for the title and buttons above.
    const z = Math.max(0.24, Math.min(1, (floor - 76) / K / (tall + 14)))
    cam.z = lerp(cam.z, z, 1 - Math.exp(-4 * dt))
    cam.x = lerp(cam.x, tip.x / 2, 1 - Math.exp(-4 * dt))
    cam.y = lerp(cam.y, (floor - H * 0.62) / (K * cam.z), 1 - Math.exp(-5 * dt))
    if (lit >= 0 && lit < 3 && (litWait += dt) > 4) light()
  }

  function stepCrow(dt: number, c: Crow) {
    const before = c.x
    c.t += dt
    if (c.away) {
      c.x += c.d * 420 * dt
      c.y += 170 * dt
      if (Math.abs(c.x - cam.x) > W / K + 200) crow = null
      return
    }
    c.x = cam.x - Math.cos((c.t * TAU) / 3.4) * 230
    c.y = lerp(c.y, topY + 104 + Math.sin(c.t * 5) * 7, 1 - Math.exp(-6 * dt))
    const f = fall.find(
      (p) => p.live && !p.crown && Math.abs(p.y + p.h / 2 - c.y) < 26 && Math.abs(p.x - c.x) < 58,
    )
    if (f) {
      fall.splice(fall.indexOf(f), 1)
      c.got = f.t
      c.away = true
      sfx.caw()
      say('Kauwa le gaya!', cam.x, topY + 90)
      hurt('', 1.1)
    }
    c.v = (c.x - before) / dt
    if (Math.abs(c.v) > 8) c.d = Math.sign(c.v)
  }

  /* ---- one picture ---- */
  function face(l: Layer) {
    const cone = l.t.startsWith('i_')
    const e = cone ? (l.t === 'i_base' ? -20 : -24) : -l.h * 0.5 + RY * 0.75
    const to = held ? held.x : fall[0]?.x
    const lookX = to === undefined ? 0 : Math.max(-3.5, Math.min(3.5, (to - l.x) / 18))
    for (const s of [-17, 17]) {
      ell(x, s, e, 10, blink < 0 ? 1.5 : 10.5, '#fff')
      if (blink >= 0) ell(x, s + lookX, e + (to === undefined ? 0 : -3.5), 5, 5.5, '#2a0a12')
    }
    x.strokeStyle = '#2a0a12'
    x.lineWidth = 3
    x.lineCap = 'round'
    x.beginPath()
    if (shake > 0) x.arc(0, e + 13, 5, Math.PI * 1.1, Math.PI * 1.9)
    else x.arc(0, e + 5, 6, 0.25 * Math.PI, 0.75 * Math.PI)
    x.stroke()
  }

  function bird(c: Crow) {
    x.save()
    x.translate(c.x, -c.y)
    x.scale(c.d, 1)
    const up = calm ? 0.3 : Math.sin(c.t * 15)
    const shape = (color: string, ...points: [number, number][]) => {
      x.fillStyle = color
      x.beginPath()
      points.forEach(([X, Y]) => x.lineTo(X, Y))
      x.fill()
    }
    if (c.got) {
      x.save()
      x.translate(8, 58)
      x.scale(0.55, 0.55)
      put(c.got, 0, 0)
      x.restore()
    }
    shape('#2b2f55', [-30, 2], [-62, -8], [-58, 6], [-64, 16], [-28, 14])
    ell(x, 0, 6, 36, 23, '#363b69')
    ell(x, 28, -10, 20, 19, '#363b69')
    ell(x, 4, 13, 22, 12, '#5a609a')
    shape('#ffab2e', [43, -16], [68, -6], [42, 0])
    shape('#e07f12', [43, -6], [62, -4], [42, 2])
    ell(x, 33, -15, 8.5, 9, '#fff')
    ell(x, 36, -14, 4, 4.5, '#1a0a12')
    x.lineWidth = 4
    x.lineCap = 'round'
    x.strokeStyle = '#1a0a12'
    x.beginPath()
    x.moveTo(24, -27)
    x.lineTo(41, -22)
    x.stroke()
    x.strokeStyle = '#ffab2e'
    x.beginPath()
    x.moveTo(-4, 26)
    x.lineTo(-2, 36)
    x.moveTo(10, 26)
    x.lineTo(12, 36)
    x.stroke()
    x.fillStyle = '#232747'
    x.beginPath()
    x.moveTo(12, -2)
    x.quadraticCurveTo(-6, -20 - up * 42, -46, -14 - up * 52)
    x.quadraticCurveTo(-34, -up * 16, -24, 10)
    x.fill()
    x.restore()
  }

  const stars = Array.from({ length: 46 }, () => [rnd(), rnd(), 0.6 + rnd() * 1.6])

  function drawBack() {
    const want = mode === 'show' ? 0 : (n / goal) * 0.9
    sky += (want - sky) * 0.04
    const part = sky < 0.5 ? 0 : 1
    const t = part ? sky * 2 - 1 : sky * 2
    const [a, b] = [look.sky[part], look.sky[part + 1]]
    x.setTransform(q, 0, 0, q, 0, 0)
    const g = x.createLinearGradient(0, 0, 0, H)
    g.addColorStop(0, mix(a[0], b[0], t))
    g.addColorStop(1, mix(a[1], b[1], t))
    x.fillStyle = g
    x.fillRect(0, 0, W, H)
    if (look.night && sky > 0.45) {
      x.globalAlpha = (sky - 0.45) * 2
      x.fillStyle = '#fff'
      for (const [sx, sy, r] of stars) x.fillRect(sx * W, sy * H * 0.8, r * 1.6, r * 1.6)
      x.globalAlpha = 1
    }
    ell(x, W * 0.78, H * (0.26 + sky * 0.3), 46 * K, 46 * K, 'rgba(255,255,255,.36)')

    const ay = H * 0.62
    if (cloud) {
      x.globalAlpha = 0.75 - (look.night ? sky * 0.5 : 0)
      for (let k = 0; k < 7; k++) {
        const w = 170 * K * (0.7 + (k % 3) * 0.25)
        const X = ((k * 0.37 * W + T * (5 + (k % 3) * 3)) % (W + w * 2)) - w
        const Y = H * 0.3 - k * 95 * K + cam.y * K * 0.55
        if (Y > -90 * K && Y < H) x.drawImage(cloud, X, Y, w, w * 0.47)
      }
      x.globalAlpha = 1
    }
    const cw = 720 * K * 0.85
    const ch = 300 * K * 0.85
    const by = (mode === 'play' ? ay + cam.y * K * 0.7 : ay + cam.y * K * cam.z) + 34 * K
    if (by - ch < H) {
      const c = street()
      for (let X = W / 2 - cw / 2 - Math.ceil(W / 2 / cw) * cw - cam.x * K * 0.3; X < W; X += cw)
        x.drawImage(c, X, by - ch, cw + 1, ch)
    }
  }

  function drawCounter(below: number, kz: number) {
    const half = W / 2 / kz + 20
    const l = cam.x - half
    const w = half * 2
    x.fillStyle = '#fff3e0'
    x.fillRect(l, -6, w, 26)
    x.fillStyle = 'rgba(58,15,26,.14)'
    x.fillRect(l, 14, w, 6)
    x.fillStyle = look.counter
    x.fillRect(l, 20, w, Math.max(0, below))
    x.fillStyle = '#fff'
    const s = 17
    for (let r = 0; r < 2; r++)
      for (let c = Math.floor(l / s); c * s < l + w; c++)
        if ((c + r) & 1) x.fillRect(c * s, 26 + r * s, s, s)
    ell(x, 0, 6, 122, 19, 'rgba(58,15,26,.22)')
    ell(x, 0, 1, 116, 18, '#dfe6ea')
    ell(x, 0, -3, 116, 18, '#fff')
    ell(x, 0, -2, 92, 13, '#e9eff2')
  }

  function drawFlames(l: Layer) {
    for (let c = 0; c < lit; c++) {
      const X = (c - 1) * 38
      const Y = -l.h - 52
      const w = calm ? 0 : Math.sin(T * 13 + c * 2) * 1.6
      ell(x, X, Y, 17, 20, 'rgba(255,221,120,.3)')
      for (const [r, color] of [
        [8, '#ff8a3c'],
        [4.5, '#fff1b0'],
      ] as [number, string][]) {
        x.fillStyle = color
        x.beginPath()
        x.moveTo(X + w, Y - r * 2)
        x.quadraticCurveTo(X + r * 1.4, Y + r * 0.3, X, Y + r)
        x.quadraticCurveTo(X - r * 1.4, Y + r * 0.3, X + w, Y - r * 2)
        x.fill()
      }
    }
  }

  function drawTower(below: number) {
    let eyes = 0
    for (let k = L.length - 1; k >= 0; k--)
      if (look.faces.includes(L[k].t)) {
        eyes = k
        break
      }
    const lean = topY ? Math.atan((Math.sin(T * 1.7) * sway) / topY) : 0
    L.forEach((l, k) => {
      if (l.y + l.h < -below - 90 && k < L.length - 3) return
      const over = L[k + 1]
      x.save()
      x.translate(l.x + l.dx, -l.y)
      x.rotate(lean)
      x.scale(1 + l.s * 0.4, 1 - l.s)
      put(l.t, 0, 0, l.gold)
      if (l.t === 'c_top' && lit > 0) drawFlames(l)
      if (l.slip) {
        const w = look.top * 0.86
        ell(x, 0, -l.h, w, RY * 0.86, look.slipColor)
        for (const [X, d] of [
          [-0.7, 13],
          [-0.25, 20],
          [0.3, 15],
          [0.72, 11],
        ]) {
          x.beginPath()
          x.roundRect(X * w - 7, -l.h + RY * 0.5, 14, d, 7)
          x.fill()
        }
        ell(x, -w * 0.35, -l.h - 3, w * 0.28, 3, 'rgba(255,255,255,.75)')
      }
      if (k === eyes) face(l)
      if (l.flag) {
        const X = look.rx + 4
        x.strokeStyle = '#fff'
        x.lineWidth = 5
        x.lineCap = 'round'
        x.beginPath()
        x.moveTo(X - 16, -l.h / 2)
        x.lineTo(X + 14, -l.h / 2 - 44)
        x.stroke()
        x.fillStyle = '#2f8f3a'
        x.beginPath()
        x.moveTo(X + 14, -l.h / 2 - 46)
        x.lineTo(X + 58, -l.h / 2 - 38 + Math.sin(T * 5) * 3)
        x.lineTo(X + 10, -l.h / 2 - 16)
        x.fill()
        x.fillStyle = '#fff'
        x.font = `800 16px ${font}`
        x.textAlign = 'center'
        x.fillText(String(l.flag), X + 25, -l.h / 2 - 30)
      }
      if (over && look.shade) {
        x.beginPath()
        x.ellipse(0, -l.h, look.top + 2, RY, 0, 0, TAU)
        x.clip()
        ell(x, over.x - l.x, -l.h + 3, look.top + 5, RY + 2, 'rgba(58,15,26,.32)')
      }
      x.restore()
    })
  }

  function drawTongs() {
    if (!held && !(mode === 'play' && opening)) return
    const X = held ? held.x : tongs.x
    const Y = -(held ? held.y : tongs.y)
    const h = held ? held.h : tongs.h
    const wide = opening * 46
    const R = look.rx
    tongs = { x: X, y: -Y, h }
    x.lineCap = 'round'
    x.lineJoin = 'round'
    if (held) {
      const m = melted()
      x.save()
      x.translate(X, Y)
      x.scale(1 + m * 0.08, 1 - m * 0.2)
      if (held.gold) {
        x.save()
        x.translate(0, -h / 2)
        x.rotate(calm ? 0 : T * 0.8)
        x.fillStyle = 'rgba(255,232,120,.75)'
        for (let i = 0; i < 10; i++) {
          x.rotate(TAU / 10)
          x.beginPath()
          x.moveTo(-9, 0)
          x.lineTo(0, -R * 1.45)
          x.lineTo(9, 0)
          x.fill()
        }
        x.restore()
      }
      put(held.t, 0, 0, held.gold)
      x.restore()
    }
    for (const s of [-1, 1]) {
      x.beginPath()
      x.moveTo(cam.x + (X - cam.x) * 0.35, Y - 330)
      x.lineTo(X + s * (R * 0.5 + wide), Y - h - 70)
      x.lineTo(X + s * (R + 7 + wide), Y - h / 2 - 12)
      x.lineTo(X + s * (R - 5 + wide), Y - h / 2 + 7)
      x.strokeStyle = '#6d7f8a'
      x.lineWidth = 11
      x.stroke()
      x.strokeStyle = '#dfe9ee'
      x.lineWidth = 6
      x.stroke()
    }
    if (n < 3 && held) {
      x.setLineDash([3, 12])
      x.strokeStyle = 'rgba(255,255,255,.9)'
      x.lineWidth = 4
      x.beginPath()
      x.moveTo(X, Y + 30)
      x.lineTo(X, -topY - 16)
      x.stroke()
      x.setLineDash([])
    }
  }

  function pill(words: string, X: number, Y: number, on: boolean) {
    x.save()
    x.translate(X, Y)
    if (on) x.scale(1.08, 1.08)
    x.fillStyle = on ? '#2f8f3a' : '#fff'
    x.beginPath()
    x.roundRect(-128, -27, 256, 54, 27)
    x.fill()
    x.fillStyle = on ? '#fff' : INK
    x.textAlign = 'center'
    x.font = `800 21px ${font}`
    x.fillText(words, 0, 8, 236)
    x.restore()
  }

  function drawWords() {
    x.textAlign = 'center'
    x.lineJoin = 'round'
    for (const o of pops) {
      x.globalAlpha = Math.min(1, o.a * 2.5)
      x.font = `800 ${25 * (o.a > 0.88 ? 1 + (o.a - 0.88) * 3 : 1)}px ${font}`
      x.lineWidth = 7
      x.strokeStyle = INK
      x.strokeText(o.t, o.x, -o.y, 330)
      x.fillStyle = o.c
      x.fillText(o.t, o.x, -o.y, 330)
    }
    x.globalAlpha = 1
  }

  function draw(g: G) {
    drawBack()
    const kz = K * cam.z
    const gy = H * 0.62 + cam.y * kz
    const ox = shake ? Math.sin(T * 70) * shake * 0.6 : 0
    g.setTransform(kz * q, 0, 0, kz * q, (W / 2 - (cam.x + ox) * kz) * q, gy * q)
    const below = (H - gy) / kz
    if (below > -30) drawCounter(below, kz)
    drawTower(below)
    for (const f of fall) {
      g.save()
      g.translate(f.x, -f.y - f.h / 2)
      g.rotate(f.r)
      if (f.sq) g.scale(1 + f.sq * 0.08, 1 - f.sq * 0.2)
      put(f.t, 0, f.h / 2, f.gold)
      g.restore()
    }
    drawTongs()
    if (crow) bird(crow)
    if (mode === 'play' && held && n < 2) {
      const ready = Math.abs(gap()) < 24
      pill(ready ? 'Ab tap karo!' : 'Ruko, beech mein aane do', cam.x, 112, ready)
    }
    for (const b of bits) {
      g.globalAlpha = Math.min(1, b.l * 2)
      if (b.sq) {
        g.fillStyle = b.c
        g.fillRect(b.x - b.r, -b.y - b.r * 0.6, b.r * 2, b.r * 1.3)
      } else ell(g, b.x, -b.y, b.r, b.r, b.c)
    }
    g.globalAlpha = 1
    drawWords()
    if (lit >= 0 && lit < 3) {
      g.setTransform(K * q, 0, 0, K * q, (W / 2) * q, H * 0.78 * q)
      pill('Tap karo, mombatti jalao', 0, 0, true)
    }
    if (mode === 'play') {
      if (look.time) hooks.onMeter(Math.min(1, clock / look.time), Math.ceil(clock))
      else if (look.melts) hooks.onMeter(1 - melted(), null)
    }
  }

  /* ---- the loop, and less sharpness on a slow phone ---- */
  let raf = 0
  let last = 0
  let frames = 0
  let spent = 0
  let tuning = true
  let tried = 0
  function tune(ms: number) {
    if (!tuning || ms > 200 || mode === 'show') return
    spent += ms
    if (++frames < 50) return
    const each = spent / frames
    frames = spent = 0
    if (tried && each > tried * 0.85) {
      // Less sharp did not make it faster: the screen itself is slow.
      q = maxSharp
      tuning = false
      resize()
    } else if (each > 24 && q > 1) {
      tried = each
      q = Math.max(1, q - 0.5)
      resize()
    } else tried = 0
  }
  function loop(now: number) {
    const ms = last ? now - last : 16
    last = now
    tune(ms)
    const dt = Math.min(0.05, ms / 1000)
    const steps = Math.ceil(dt / 0.0085)
    for (let i = 0; i < steps; i++) step(dt / steps)
    draw(x)
    raf = requestAnimationFrame(loop)
  }

  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  resize()
  display()
  raf = requestAnimationFrame(loop)

  return {
    start,
    tap: () => (mode === 'end' ? light() : drop()),
    setSheet: (px) => {
      sheet = px
    },
    destroy: () => {
      cancelAnimationFrame(raf)
      observer.disconnect()
      timers.forEach(clearTimeout)
    },
  }
}
