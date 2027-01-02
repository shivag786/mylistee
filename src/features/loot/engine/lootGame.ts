import crates from '@/assets/loot/crates.webp'
import pots from '@/assets/loot/matka.webp'
import cart from '@/assets/loot/thela.webp'
import {
  CL,
  KF,
  LP,
  SM,
  TAU,
  createFaces,
  drawCar,
  drawRunner,
  fall,
  loadPicture,
  loadRig,
  loco,
  shadow,
  speed,
  tease,
  type Gait,
  type MoodKey,
  type Pose,
  type RunnerKey,
} from './rig'
import { createStreet } from './street'

export const RUNNERS: RunnerKey[] = ['samosa', 'chai', 'burger']
export const MOMENTS = ['call', 'found', 'tease', 'miss', 'hit'] as const
/** What a runner says; the same key names its words and its recording. */
export type LineKey = `${RunnerKey}-${(typeof MOMENTS)[number]}` | 'pair-call' | 'car-call' | 'car-wobble' | 'car-hit'

/** One play, in seconds. */
export const PLAY_SECONDS = 60
/** How long the plate flies. */
const FLIGHT = 0.36
/** Half the room between two who hold hands. */
const APART = 148

/** How hard each level is; who runs in it is drawn anew in every play. */
interface Level {
  gait: Gait
  pair?: boolean
  /** They flee by car, and never hide. */
  car?: boolean
  /** Plates it takes. */
  hits: number
  jumps?: boolean
}
export const LEVELS: Level[] = [
  { gait: 'walk', hits: 1 },
  { gait: 'jog', hits: 1, jumps: true },
  { gait: 'jog', hits: 1, pair: true },
  { gait: 'run', hits: 2, pair: true, car: true },
]

/** Hiding places stand in a full circle around the player. */
const PLACES = 7
const PROPS = [
  { src: crates, w: 366, h: 400 },
  { src: pots, w: 484, h: 320 },
  { src: cart, w: 500, h: 420 },
]
interface Place {
  /** Where in the circle, in radians. */
  a: number
  /** 1 is near, less is further away. */
  depth: number
  prop: number
  shake: number
}

export interface LootGameHooks {
  /** The words of a line, in the language shown now. */
  words: (line: LineKey) => string
  bang: (inARow: number) => string
  /** Shown when a hiding place is hit: somebody was there, or nobody. */
  behind: (somebody: boolean) => string
  onLine: (line: LineKey) => void
  onLevel: (level: number) => void
  /** Whether a runner can be seen now, or has to be looked for. */
  onSight: (seen: boolean) => void
  onSeconds: (left: number) => void
  onThrow: () => void
  onHit: () => void
  onKnock: () => void
  onMiss: () => void
  onStep: (light: boolean) => void
  onEnd: (result: { won: boolean; caught: number; seconds: number }) => void
}

export interface LootGame {
  start: () => void
  /** Throws the plate at a point of the canvas, in CSS pixels. */
  throwAt: (x: number, y: number) => void
  /** For the keyboard: throws at whoever can be seen, else turns towards the sound. */
  throwAhead: () => void
  /** Looks around by a finger's or mouse's way, in CSS pixels. */
  turnBy: (dx: number) => void
  /** Looks where the phone points: its compass angle in radians. */
  turnTo: (heading: number) => void
  setCamera: (video: HTMLVideoElement | null) => void
  destroy: () => void
}

const pick = <T>(from: readonly T[]): T => from[Math.floor(Math.random() * from.length)]
const between = (a: number, b: number) => a + Math.random() * (b - a)
/** The short way round, from -π to π. */
export const wrap = (a: number) => a - TAU * Math.round(a / TAU)

/** A new circle of hiding places; two alike never stand next to each other in it. */
export function scatter(from: number): Place[] {
  const places: Place[] = []
  for (let i = 0; i < PLACES; i++) {
    const near = [places[i - 1]?.prop, i === PLACES - 1 ? places[0].prop : undefined]
    places.push({
      a: from + ((i + 0.5) / PLACES) * TAU + between(-0.1, 0.1),
      depth: between(0.74, 1),
      prop: pick(PROPS.map((_, n) => n).filter((n) => !near.includes(n))),
      shake: 0,
    })
  }
  return places
}

/** Who runs in each level of this play. */
export function casting(): RunnerKey[][] {
  const order = [...RUNNERS].sort(() => Math.random() - 0.5)
  const two = () => [...RUNNERS].sort(() => Math.random() - 0.5).slice(0, 2)
  return [[order[0]], [order[1]], two(), two()]
}

const blendPose = (a: Pose, b: Pose, u: number): Pose => {
  const mix = (x: unknown, y: unknown): unknown =>
    Array.isArray(x)
      ? x.map((v, i) => mix(v, (y as unknown[] | undefined)?.[i] ?? v))
      : typeof x === 'number' && typeof y === 'number'
        ? LP(x, y, u)
        : u > 0.5 && y !== undefined
          ? y
          : x
  const out = { ...a }
  for (const k of ['x', 'y', 'r', 'sx', 'sy', 'bend', 'feet', 'air'] as const)
    (out as Record<string, unknown>)[k] = mix(a[k], b[k])
  // The elbow turns with the hand; who holds a hand does not let go.
  out.hands = a.hands.map((h, i) => {
    const to = b.hands[i]
    return h[4] ? h : [LP(h[0], to[0], u), LP(h[1], to[1], u), 0, u > 0.5 ? to[3] : h[3], 0, LP(h[5] ?? -1, to[5] ?? -1, u)]
  })
  return out
}

/**
 * Hide and seek with a plate: four levels in one minute, in a full circle around
 * the player, over the camera's picture or a drawn street. Who runs, where they
 * hide and when they bolt is new in every play. Give the canvas a size with CSS.
 */
export async function createLootGame(canvas: HTMLCanvasElement, hooks: LootGameHooks, calm: boolean): Promise<LootGame> {
  const g = canvas.getContext('2d')!
  const [plate, ...props] = await Promise.all([loadRig(), ...PROPS.map((p) => loadPicture(p.src))])
  const street = createStreet()
  let feel = createFaces()

  let W = 0
  let H = 0
  let K = 1
  let ground = 0
  /** Pixels for one radian of turning. */
  let P = 1
  const fit = () => {
    const ratio = Math.min(window.devicePixelRatio || 1, 2)
    W = canvas.clientWidth
    H = canvas.clientHeight
    canvas.width = Math.round(W * ratio)
    canvas.height = Math.round(H * ratio)
    g.setTransform(ratio, 0, 0, ratio, 0, 0)
    // Not too small on a tall phone, not too big on a wide screen.
    K = Math.min((H * 0.5) / 430, W / 620) * 0.92
    ground = H * 0.82
    // About what a phone's camera sees.
    P = W / (W < H ? 0.85 : 1.25)
  }
  fit()
  const resized = new ResizeObserver(fit)
  resized.observe(canvas)

  let camera: HTMLVideoElement | null = null
  let clock = 0
  let phase: 'idle' | 'play' | 'over' = 'idle'
  let left = PLAY_SECONDS
  let told = PLAY_SECONDS
  let inARow = 0
  let caught = 0

  // Where the player looks, where that is going, and the phone's own zero.
  let look = 0
  let want = 0
  let zero: number | null = null
  let places = scatter(0)
  let cast = casting()

  // The level on stage.
  let at = 0
  let state: 'hide' | 'run' | 'wobble' | 'down' = 'run'
  /** Where they are: in the circle, on the screen, how near, and which way they face. */
  let where = 0
  let x = 0
  let depth = 1
  let dir = 1
  let from = 0
  let to = 0
  let peek = 0
  let side = 1
  /** How long they have been looked at in this hiding place, and how long they bear it. */
  let watched = 0
  let nerve = 2
  let callIn = 0
  let unseen = 0
  let seen: boolean | null = null
  let feint: number | null = null
  let hitsLeft = 1
  let since = 0
  let age = 0
  let teaseAt: number | null = null
  let teaseHere: number | null = null
  let teasing = 0
  let stun = 0
  let gloat = 0
  let line: LineKey | null = null
  let lineFor = 0
  let turn = 0
  let lift = 0
  let foot = -1

  let flying: { x: number; y: number; t: number } | null = null
  let star: { x: number; y: number; t: number; text: string } | null = null
  let freeze = 0
  let slow = 0
  let shake = 0
  let dust: { x: number; y: number; vx: number; vy: number; r: number; t: number }[] = []

  const level = () => LEVELS[at]
  const who = () => cast[at]
  const screenX = (a: number) => W / 2 + wrap(a - look) * P
  /** Things further away stand higher and smaller. */
  const floorAt = (d: number) => LP(H * 0.5, ground, d)
  const pace = () => (level().car ? 330 : speed(level().gait) * (level().gait === 'walk' ? 1.15 : 0.72)) * K * depth
  const halfWidth = () => (level().car ? 330 : level().pair ? 340 : 200) * K * depth
  const inView = () => Math.abs(x - W / 2) < W / 2 + 30 * K

  function say(next: LineKey, seconds = 1.9) {
    line = next
    lineFor = seconds
    if (phase === 'play') hooks.onLine(next)
  }
  const call = () => say(level().car ? 'car-call' : level().pair ? 'pair-call' : `${who()[0]}-call`, 1.9)

  /** Behind a thing, until they are watched for too long. */
  function hide(place: number) {
    state = 'hide'
    from = to = place
    where = places[place].a
    depth = places[place].depth
    watched = 0
    nerve = between(1.7, 3.4)
    callIn = between(0.3, 0.8)
    side = Math.random() < 0.5 ? -1 : 1
    teaseAt = null
  }

  /** Off to another hiding place: most often across the player's view. */
  function bolt() {
    const across = wrap(where - look) > 0 ? -1 : 1
    const way = Math.random() < 0.7 ? across : -across
    to = (from + way * (Math.random() < 0.6 ? 1 : 2) + PLACES * 2) % PLACES
    where = places[from].a + (side * peek * 130 * K) / P
    state = 'run'
    peek = 0
    age = 0
    teaseAt = null
    teaseHere = !level().jumps && Math.random() < 0.65 ? between(0.3, 0.6) : null
    feint = Math.random() < 0.3 ? between(0.45, 0.75) : null
  }

  function enter(n: number) {
    at = n
    hitsLeft = level().hits
    since = 0
    age = 0
    teasing = 0
    stun = 0
    gloat = 0
    peek = 0
    unseen = 0
    line = null
    feel = createFaces()
    if (phase !== 'play') {
      // Behind the first panel: a jog along the street, and the look goes with them.
      state = 'run'
      depth = 0.95
      dir = 1
      where = look
      return
    }
    if (level().car) {
      state = 'run'
      depth = 0.86
      dir = Math.random() < 0.5 ? -1 : 1
      where = look - dir * between(1.1, 1.7)
      teaseAt = null
      feint = between(2.4, 4)
      call()
    } else {
      // Out of sight, but not behind the player's back.
      const far = (p: Place) => Math.abs(wrap(p.a - look))
      const good = places.map((_, i) => i).filter((i) => far(places[i]) > (W / 2 + 120 * K) / P && far(places[i]) < 2.2)
      hide(good.length ? pick(good) : places.reduce((best, p, i) => (far(p) > far(places[best]) ? i : best), 0))
    }
    hooks.onLevel(n + 1)
  }

  function end(won: boolean) {
    phase = 'over'
    line = null
    flying = null
    hooks.onEnd({ won, caught, seconds: Math.round(PLAY_SECONDS - left) })
  }

  function puff(px: number, n: number, way = 1) {
    if (calm) return
    for (let i = 0; i < n; i++)
      dust.push({
        x: px + (Math.random() - 0.5) * 30 * K,
        y: floorAt(depth) - 4,
        vx: (-40 - Math.random() * 50) * way * dir,
        vy: -20 - Math.random() * 40,
        r: (7 + Math.random() * 9) * K * 1.6,
        t: 0,
      })
  }

  const place = (px: number, py: number, s: number, paint: () => void, face = 1) => {
    g.save()
    g.translate(px, py)
    g.scale(s * face, s)
    paint()
    g.restore()
  }

  function backdrop() {
    if (!camera || camera.readyState < 2) return street(g, W, H, ground, K, look * P, TAU * P)
    const r = Math.max(W / camera.videoWidth, H / camera.videoHeight)
    const w = camera.videoWidth * r
    const h = camera.videoHeight * r
    g.drawImage(camera, (W - w) / 2, (H - h) / 2, w, h)
  }

  /** Two of them, hand in hand. */
  function holdHands(t: number): [Pose, Pose] {
    const a = loco(who()[0], t, 'jog')
    const b = loco(who()[1], t + 0.07, 'jog')
    const y = -178 + Math.sin(t * 24) * 9
    a.hands[1] = [APART, y, 0, 0, 1, -1]
    b.hands[0] = [-APART, y, 0, 0, 1, 1]
    return [a, b]
  }

  function moodOf(i: number, threatened: boolean): MoodKey {
    if (state === 'down') {
      const u = since - (level().car ? 0.75 : 0) - i * 0.16
      return u < 0.55 ? 'shock' : u < 1.5 ? 'dizzy' : 'sad'
    }
    if (state === 'wobble') return 'fear'
    if (stun > 0) return 'shock'
    if (threatened) return i ? 'shock' : 'fear'
    if (gloat > 0 || teasing > 0.5) return 'laugh'
    if (level().car) return i ? 'angry' : 'happy'
    return i ? 'happy' : 'smirk'
  }

  /** Where they go next. Nothing is drawn here. */
  function move(dt: number) {
    const v = level()
    since += dt
    age += dt
    gloat = Math.max(0, gloat - dt)
    stun = Math.max(0, stun - dt)
    lineFor -= dt
    if (lineFor <= 0) line = null
    x = screenX(where)

    if (state === 'hide') {
      const home = places[from]
      const open = Math.abs(x - W / 2) < W / 2 - 40 * K
      callIn -= dt
      if (callIn <= 0) {
        call()
        home.shake = 1
        callIn = between(2.6, 3.6)
      }
      if (open) {
        watched += dt
        const turnOf = Math.floor((watched - 0.35) / 1.45)
        const out = watched > 0.35 && (watched - 0.35) % 1.45 < 0.95
        if (out && peek < 0.05) side = (turnOf + from) % 2 ? -1 : 1
        peek += ((out ? 1 : 0) - peek) * (1 - Math.exp(-dt * 12))
        if (watched > nerve) bolt()
      } else {
        watched = Math.max(0, watched - dt)
        peek *= Math.exp(-dt * 12)
      }
    }

    // One stop to tease, somewhere on the way: the best moment to throw.
    const gone = v.car || state !== 'run' ? 0 : way()
    if (state === 'run' && teaseHere !== null && gone > teaseHere && inView() && !v.car) {
      teaseHere = null
      teaseAt = age
      say(`${pick(who())}-tease`, 1.6)
    }
    const stops = stun > 0 || (teaseAt !== null && state === 'run' && age - teaseAt < 1.5)
    teasing += ((stops ? 1 : 0) - teasing) * (1 - Math.exp(-dt * 11))

    let jump = 0
    if (v.jumps && state === 'run' && stun <= 0) {
      const u = (age % 1.7) / 0.72
      if (u < 1) jump = Math.sin(Math.PI * u) * 150
      lift = jump
    }
    if (state === 'run') {
      const step = pace() * dt * (1 - teasing)
      turn += step / (42 * K * depth)
      if (phase === 'idle') where += step / P
      else if (v.car) {
        where += (step / P) * dir
        if (feint !== null && age > feint) {
          // Now a sharp turn back, now a stop to laugh: that is when to throw.
          if (inView() || Math.random() < 0.4) {
            teaseAt = age
            say(`${pick(who())}-tease`, 1.6)
          } else dir = -dir
          feint = age + between(2.6, 4)
          puff(x, 6, -1)
        }
      } else {
        const rest = wrap(places[to].a - where)
        dir = rest < 0 ? -1 : 1
        where += Math.min(Math.abs(rest), step / P) * dir
        depth = LP(places[from].depth, places[to].depth, CL(way(), 0, 1))
        if (feint !== null && gone > feint) {
          feint = null
          ;[from, to] = [to, from]
        } else if (Math.abs(rest) < 0.02) hide(to)
      }
    }
    if (state === 'wobble') {
      where += ((pace() * 0.5 * dt) / P) * dir
      if (since > 0.7) state = 'run'
    }
    // Hit at the edge: they roll into view, so the fall is seen.
    if (state === 'down') {
      if (v.car) where += ((pace() * Math.max(0, 1 - since / 0.7) * dt) / P) * dir
      const edge = Math.min(W / 2, halfWidth() * 0.95)
      if (since < 0.8) where += ((CL(x, edge, W - edge) - x) * (1 - Math.exp(-dt * 7))) / P
    }
    x = screenX(where)

    const now = state !== 'hide' ? inView() : Math.abs(x - W / 2) < W / 2
    unseen = now ? 0 : unseen + dt
    if (now !== seen) {
      seen = now
      if (phase === 'play') hooks.onSight(now)
    }
    if (v.car && state === 'run' && phase === 'play' && !line && unseen > 1.5) call()
    return jump
  }

  /** How much of the way to the next hiding place is behind them, 0 to 1. */
  function way() {
    const all = Math.abs(wrap(places[to].a - places[from].a)) || 1
    return 1 - Math.abs(wrap(places[to].a - where)) / all
  }

  function drawPlace(p: Place, dt: number) {
    const px = screenX(p.a)
    const size = PROPS[p.prop]
    p.shake = Math.max(0, p.shake - dt * 1.6)
    if (Math.abs(px - W / 2) > W / 2 + size.w * K) return
    place(px, floorAt(p.depth), K * p.depth, () => {
      g.fillStyle = '#0003'
      g.beginPath()
      g.ellipse(0, -4, size.w * 0.52, 20, 0, 0, TAU)
      g.fill()
      g.rotate(Math.sin(clock * 38) * 0.05 * p.shake)
      g.drawImage(props[p.prop], -size.w / 2, -size.h, size.w, size.h)
    })
  }

  function drawThem(dt: number, jump: number) {
    const v = level()
    const k = K * depth
    const floor = floorAt(depth)
    if (!inView() && Math.abs(x - W / 2) > W / 2 + halfWidth() * 1.4) return

    // All of them look at the plate that comes.
    const threatened = flying !== null && Math.abs(flying.x - x) < 430 * K
    const eyeX = (flying ? CL((LP(W / 2, flying.x, flying.t) - x) / (260 * K), -1, 1) : 0.5 * dir) * dir
    const eyeY = flying ? 0.7 - flying.t * 0.9 : 0
    const talks = line !== null && state !== 'down' && !threatened
    const faces = who().map((_, i) =>
      feel(`${i}`, moodOf(i, threatened), eyeX, eyeY, dt, talks && (!v.pair || age % 2.4 < 1.2 === (i === 0))),
    )
    if (v.car) return car(k, floor, faces)

    if (state === 'hide') {
      // One looks out at one side, two at both.
      const size = PROPS[places[from].prop]
      const small = Math.min(0.9, size.h / 440)
      who().forEach((r, i) => {
        const way = v.pair ? (i ? 1 : -1) : side
        const p = tease(r, clock + i * 0.3)
        p.f = faces[i]
        place(x + way * LP(0, size.w * 0.5 + 24, peek) * k, floor - 6 * k, k * LP(small * 0.86, small, peek), () => {
          g.rotate(way * 0.14 * peek)
          drawRunner(g, r, p)
        })
      })
      return
    }

    const t = v.gait === 'walk' ? clock * 1.15 : clock * 0.72
    const shift = (i: number) => (v.pair ? (i ? APART : -APART) * k * dir : 0)
    if (state === 'run') {
      const poses = v.pair ? holdHands(t) : [loco(who()[0], t, v.gait)]
      poses.forEach((run, i) => {
        const r = who()[i]
        const p = teasing > 0.01 ? blendPose(run, tease(r, clock + i * 0.3), teasing) : run
        p.f = faces[i]
        place(
          x + shift(i),
          floor,
          k,
          () => {
            shadow(g, p.x, 120, p.air + jump)
            g.translate(0, -jump)
            drawRunner(g, r, p)
          },
          dir,
        )
      })
      const beat = Math.floor((poses[0].ph ?? 0) * 2)
      if (beat !== foot) {
        foot = beat
        if (teasing < 0.3 && !jump && x > 0 && x < W) {
          if (v.gait !== 'walk') puff(x - 20 * k * dir, 2)
          if (phase === 'play') hooks.onStep(v.gait === 'walk')
        }
      }
      return
    }
    who().forEach((r, i) => {
      const p = fall(r, CL(since - i * 0.16, 0, 2.1), clock)
      p.f = faces[i]
      place(
        x + shift(i),
        floor - lift * k * Math.max(0, 1 - since / 0.5),
        k,
        () => {
          shadow(g, p.x, 120, p.air)
          drawRunner(g, r, p)
        },
        dir,
      )
    })
  }

  function car(k: number, floor: number, faces: ReturnType<typeof feel>[]) {
    const out = state === 'down' && since > 0.75
    place(
      x,
      floor,
      k,
      () =>
        drawCar(g, {
          T: clock,
          a: turn,
          f: faces,
          who: who() as [RunnerKey, RunnerKey],
          out,
          br: state === 'down' && since < 0.9 ? 1 : 0,
          pitch:
            state === 'wobble'
              ? Math.sin(clock * 26) * 0.05
              : state === 'down'
                ? KF(since, [[0, 0], [0.25, 0.09], [0.7, 0.07], [0.95, -0.03], [1.2, 0]])
                : 0,
        }),
      dir,
    )
    if (!out) return
    // They tumble out, one to each side.
    const near = W < 600
    who().forEach((r, i) => {
      const u = since - 0.75 - i * 0.18
      const q = CL(u / 0.5, 0, 1)
      const p = fall(r, Math.max(0.02, u), clock)
      p.f = faces[i]
      place(
        x + LP(i ? 40 : -90, i ? 310 : -300, SM(q)) * k * (near ? 0.62 : 1),
        floor - KF(u, [[0, 90], [0.22, 150], [0.5, 0]]) * k,
        k * LP(0.6, near ? 0.64 : 0.86, q),
        () => {
          if (q >= 1) shadow(g, p.x, 120, 0)
          drawRunner(g, r, p)
        },
      )
    })
  }

  function drawPlate(px: number, py: number, angle: number, size: number) {
    const w = 150 * K * size
    const h = (w * plate.height) / plate.width
    g.save()
    g.translate(px, py)
    g.rotate(angle)
    g.drawImage(plate, -w / 2, -h / 2, w, h)
    g.restore()
  }

  /** The hiding place under a point, the nearest first. */
  const placeAt = (px: number, py: number) =>
    places
      .filter((p) => {
        const s = K * p.depth
        const size = PROPS[p.prop]
        return Math.abs(px - screenX(p.a)) < size.w * 0.52 * s && py < floorAt(p.depth) + 30 * s && py > floorAt(p.depth) - (size.h + 40) * s
      })
      .sort((a, b) => b.depth - a.depth)[0]

  function land(target: { x: number; y: number }, jump: number) {
    const v = level()
    const k = K * depth
    const middle = floorAt(depth) - (v.car ? 170 : 190) * k - jump * k
    const high = Math.abs(target.y - middle) < (v.car ? 235 : 220) * k
    if (state === 'hide') {
      const reach = PROPS[places[from].prop].w * 0.5 + 24
      const heads = v.pair ? [-1, 1] : [side]
      const head = peek > 0.45 && high ? heads.find((s) => Math.abs(target.x - (x + s * reach * k)) < 125 * k) : undefined
      if (head !== undefined) {
        where += v.pair ? 0 : (head * reach * k) / P
        depth += 0.03
        return struck(0)
      }
      const knocked = placeAt(target.x, target.y)
      if (knocked) {
        knocked.shake = 1
        hooks.onKnock()
        if (knocked === places[from]) {
          // Found: a moment of shock, then they run.
          const s = side
          bolt()
          where = places[from].a + (v.pair ? 0 : (s * reach * k) / P)
          depth = Math.min(1.03, depth + 0.02)
          stun = 0.85
          teasing = 1
          star = { x: target.x, y: target.y - 90 * K, t: 0, text: hooks.behind(true) }
          say(`${who()[0]}-found`, 1.3)
          return
        }
        star = { x: target.x, y: target.y - 90 * K, t: 0, text: hooks.behind(false) }
      }
      return missed()
    }
    if (state !== 'run') return
    const reach = (v.car ? 290 : v.pair ? 320 : 165) * k
    if (Math.abs(target.x - x) < reach && high) return struck(jump)
    const knocked = placeAt(target.x, target.y)
    if (knocked) {
      knocked.shake = 1
      hooks.onKnock()
    }
    missed()
  }

  function missed() {
    inARow = 0
    gloat = 1.3
    // The laugh also tells where they are.
    say(`${pick(who())}-miss`, 1.4)
    callIn = Math.max(callIn, 1.8)
    hooks.onMiss()
  }

  function struck(jump: number) {
    const v = level()
    const k = K * depth
    x = screenX(where)
    inARow++
    hitsLeft--
    since = 0
    gloat = 0
    stun = 0
    lift = jump
    hooks.onHit()
    state = hitsLeft > 0 ? 'wobble' : 'down'
    if (state === 'down') {
      caught += v.pair ? 2 : 1
      if (at === LEVELS.length - 1) slow = 0.9
    }
    say(state === 'wobble' ? 'car-wobble' : v.car ? 'car-hit' : `${who()[0]}-hit`, 1.4)
    freeze = 0.09
    shake = calm ? 0 : 1
    star = {
      x: x + (x > W * 0.6 ? -1 : 1) * (v.car ? 330 : v.pair ? 390 : 260) * k,
      y: floorAt(depth) - 330 * k,
      t: 0,
      text: hooks.bang(inARow),
    }
    puff(x, 7, -1)
  }

  /** What is said, over who says it; out of sight it hangs at the edge and points there. */
  function bubble(text: string | null, px: number, py: number) {
    const away = px < 0 ? -1 : px > W ? 1 : 0
    if (away && text === null) return arrow(away, H * 0.5)
    if (text === null) return
    const size = W < 600 ? 17 : 20
    g.font = `800 ${size}px ${FONT}`
    const w = g.measureText(text).width + 28
    const h = size + 20
    const gap = away ? 46 : 10
    const bx = CL(px - w / 2, away < 0 ? gap : 10, Math.max(10, W - w - (away > 0 ? gap : 10)))
    const by = away ? H * 0.5 - h / 2 : Math.max(150, py - h)
    g.fillStyle = '#fff'
    g.strokeStyle = '#16232a22'
    g.lineWidth = 2
    g.beginPath()
    g.roundRect(bx, by, w, h, 15)
    g.fill()
    g.stroke()
    if (away) arrow(away, H * 0.5)
    else {
      const tail = CL(px, bx + 18, bx + w - 18)
      g.fillStyle = '#fff'
      g.beginPath()
      g.moveTo(tail - 8, by + h - 1)
      g.lineTo(tail + 8, by + h - 1)
      g.lineTo(tail, by + h + 10)
      g.fill()
    }
    g.fillStyle = '#16232a'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(text, bx + w / 2, by + h / 2 + 1)
  }

  /** Turn this way. */
  function arrow(way: number, y: number) {
    const nudge = calm ? 0 : Math.sin(clock * 9) * 4
    place(way < 0 ? 22 - nudge : W - 22 + nudge, y, 1, () => {
      g.beginPath()
      g.arc(0, 0, 17, 0, TAU)
      g.fillStyle = '#fac83a'
      g.fill()
      g.lineWidth = 3
      g.strokeStyle = '#fff'
      g.stroke()
      g.beginPath()
      g.moveTo(-4 * way, -7)
      g.lineTo(4 * way, 0)
      g.lineTo(-4 * way, 7)
      g.strokeStyle = '#16232a'
      g.lineWidth = 4
      g.lineCap = 'round'
      g.lineJoin = 'round'
      g.stroke()
    })
  }

  /** The circle around the player: hiding places, what is in view, and a ping when they call. */
  function radar() {
    const r = W < 600 ? 34 : 44
    place(r + 16, H - r - 20, 1, () => {
      g.beginPath()
      g.arc(0, 0, r, 0, TAU)
      g.fillStyle = '#0d4a45d9'
      g.fill()
      g.lineWidth = 2.5
      g.strokeStyle = '#ffffffcc'
      g.stroke()
      const half = W / 2 / P
      g.beginPath()
      g.moveTo(0, 0)
      g.arc(0, 0, r - 2, -Math.PI / 2 - half, -Math.PI / 2 + half)
      g.closePath()
      g.fillStyle = '#fac83a59'
      g.fill()
      const dot = (a: number, away: number, size: number, fill: string) => {
        g.beginPath()
        g.arc(Math.sin(a - look) * r * away, -Math.cos(a - look) * r * away, size, 0, TAU)
        g.fillStyle = fill
        g.fill()
      }
      for (const p of places) dot(p.a, 0.72, 3, '#ffffffb3')
      if (line && state !== 'down') {
        dot(where, 0.72, 6 + Math.sin(clock * 12) * 1.5, '#fac83a')
        dot(where, 0.72, 2.5, '#16232a')
      }
    })
  }

  function burst(dt: number) {
    if (!star) return
    star.t += dt
    const grow = CL(star.t / 0.12, 0, 1) * (star.t > 0.6 ? Math.max(0, 1 - (star.t - 0.6) / 0.2) : 1)
    const R = W < 600 ? 62 : 88
    place(CL(star.x, W * 0.24, W * 0.76), Math.max(140, star.y), grow, () => {
      g.rotate(-0.08)
      g.beginPath()
      for (let i = 0; i < 28; i++) {
        const a = (i / 28) * TAU
        const o = i % 2 ? R * 0.74 : R * (1.15 + 0.18 * Math.sin(i * 5))
        g.lineTo(Math.cos(a) * o * 1.35, Math.sin(a) * o * 0.82)
      }
      g.closePath()
      g.fillStyle = '#fac83a'
      g.fill()
      g.lineWidth = 5
      g.strokeStyle = '#fff'
      g.stroke()
      g.fillStyle = '#16232a'
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.font = `800 ${star!.text.length > 6 ? R * 0.36 : R * 0.52}px ${FONT}`
      g.fillText(star!.text, 0, 3)
    })
    if (star.t > 0.8) star = null
  }

  function countDown(dt: number) {
    // The last runner already falls: it counts.
    if (phase !== 'play' || (state === 'down' && at === LEVELS.length - 1)) return
    left = Math.max(0, left - dt)
    const seconds = Math.ceil(left)
    if (seconds !== told) {
      told = seconds
      hooks.onSeconds(seconds)
    }
    if (left === 0) end(false)
  }

  function frame(real: number) {
    countDown(real)
    let dt = real
    if (freeze > 0) {
      freeze -= real
      dt *= 0.05
    } else if (slow > 0) {
      slow -= real
      dt *= 0.35
    }
    clock += dt

    // What was drawn on the screen stays where it is in the room.
    if (phase === 'idle') want = where
    const before = look
    look += (want - look) * (1 - Math.exp(-real * 18))
    const slid = (look - before) * P
    for (const thing of [flying, star, ...dust]) if (thing) thing.x -= slid

    g.clearRect(0, 0, W, H)
    g.save()
    shake = Math.max(0, shake - dt * 3.2)
    if (shake > 0) {
      const z = 1 + shake * 0.07
      g.translate(W / 2, ground)
      g.scale(z, z)
      g.translate(-W / 2 + Math.sin(clock * 90) * shake * 4.5, -ground + Math.cos(clock * 77) * shake * 3.6)
    }
    backdrop()
    const jump = phase === 'over' ? 0 : move(dt)
    // From far to near; who hides or passes is just behind the thing at the same place.
    const scene = places.map((p) => ({ depth: p.depth, paint: () => drawPlace(p, dt) }))
    if (phase !== 'over') scene.push({ depth: depth - 0.005, paint: () => drawThem(dt, jump) })
    scene.sort((a, b) => a.depth - b.depth).forEach((one) => one.paint())
    dust = dust.filter((d) => (d.t += dt) < 0.7)
    for (const d of dust) {
      d.x += d.vx * dt
      d.y += d.vy * dt
      g.globalAlpha = 0.4 * (1 - d.t / 0.7)
      g.fillStyle = '#f3dfbd'
      g.beginPath()
      g.arc(d.x, d.y, d.r * (1 + d.t * 1.6), 0, TAU)
      g.fill()
    }
    g.globalAlpha = 1
    burst(dt)
    if (phase === 'play') {
      const top = state === 'hide' ? PROPS[places[from].prop].h + 30 : level().car ? 400 : 440
      const lost = unseen > (level().car ? 2.5 : 7)
      if (line || lost) bubble(line && hooks.words(line), x, floorAt(depth) - (top + jump) * K * depth)
      radar()
      if (flying) {
        flying.t += dt / FLIGHT
        const u = CL(flying.t, 0, 1)
        drawPlate(LP(W / 2, flying.x, u), LP(H + 20, flying.y, u) - 90 * K * Math.sin(Math.PI * u), u * 9, LP(1.25, 0.8, u))
        if (u >= 1) {
          const target = flying
          flying = null
          land(target, jump)
        }
      } else if (state === 'run' || state === 'hide') drawPlate(W / 2, H - 40 * K, 0, 1.3)
    }
    if (state === 'down' && phase !== 'over' && since > (level().car ? 2.9 : 1.7)) {
      if (at < LEVELS.length - 1) enter(at + 1)
      else end(true)
    }
    g.restore()
  }

  let last = 0
  let loop = 0
  const tick = (now: number) => {
    const dt = Math.min(0.04, (now - last) / 1000 || 0)
    last = now
    if (W > 0 && !document.hidden) frame(dt)
    loop = requestAnimationFrame(tick)
  }
  enter(2)
  loop = requestAnimationFrame(tick)

  function throwAt(px: number, py: number) {
    if (phase !== 'play' || flying || state === 'down' || state === 'wobble') return
    flying = { x: px, y: py, t: 0 }
    hooks.onThrow()
  }

  function turnBy(dx: number) {
    if (phase !== 'play') return
    const by = (-dx * 1.6) / P
    want += by
    if (zero !== null) zero += by
  }

  return {
    start() {
      phase = 'play'
      left = PLAY_SECONDS
      told = PLAY_SECONDS
      inARow = 0
      caught = 0
      flying = null
      star = null
      seen = null
      want = look
      zero = null
      places = scatter(look)
      cast = casting()
      hooks.onSeconds(PLAY_SECONDS)
      enter(0)
    },
    throwAt,
    throwAhead() {
      if (!inView()) return turnBy((-wrap(where - look) * P) / 1.6)
      const ahead = state === 'run' ? pace() * dir * FLIGHT * (1 - teasing) : 0
      const out = state === 'hide' && !level().pair && peek > 0.45 ? side * (PROPS[places[from].prop].w * 0.5 + 24) * K * depth : 0
      throwAt(x + ahead + out, floorAt(depth) - 190 * K * depth)
    },
    turnBy,
    turnTo(heading) {
      if (phase !== 'play') return
      if (zero === null) zero = want - heading
      want += wrap(heading + zero - want)
    },
    setCamera(video) {
      camera = video
    },
    destroy() {
      cancelAnimationFrame(loop)
      resized.disconnect()
    },
  }
}

const FONT = '"Baloo 2", "Noto Sans Devanagari", Metropolis, sans-serif'
