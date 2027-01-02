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

/** What a runner says; the same key names its words and its recording. */
export type LineKey =
  | 'samosa-start'
  | 'samosa-tease'
  | 'samosa-miss'
  | 'samosa-near'
  | 'samosa-hit'
  | 'pair-start'
  | 'chai-start'
  | 'chai-hit'
  | 'chai-escape'
  | 'burger-start'
  | 'burger-wobble'
  | 'burger-hit'

/** One play, in seconds. */
export const PLAY_SECONDS = 60
/** How long the plate flies. */
const FLIGHT = 0.36
/** Half the room between two who hold hands. */
const APART = 148

interface Level {
  who: [RunnerKey] | [RunnerKey, RunnerKey]
  gait: Gait
  /** They flee by car. */
  car?: boolean
  /** Plates it takes. */
  hits: number
  jumps?: boolean
  start: LineKey
  hit: LineKey
}
export const LEVELS: Level[] = [
  { who: ['samosa'], gait: 'walk', hits: 1, start: 'samosa-start', hit: 'samosa-hit' },
  { who: ['chai'], gait: 'jog', hits: 1, jumps: true, start: 'chai-start', hit: 'chai-hit' },
  { who: ['samosa', 'chai'], gait: 'jog', hits: 1, start: 'pair-start', hit: 'samosa-hit' },
  { who: ['samosa', 'burger'], gait: 'run', car: true, hits: 2, start: 'burger-start', hit: 'burger-hit' },
]

export interface LootGameHooks {
  /** The words of a line, in the language shown now. */
  words: (line: LineKey) => string
  bang: (inARow: number) => string
  onLine: (line: LineKey) => void
  onLevel: (level: number) => void
  onSeconds: (left: number) => void
  onThrow: () => void
  onHit: () => void
  onMiss: () => void
  onStep: (light: boolean) => void
  onEnd: (result: { won: boolean; caught: number; seconds: number }) => void
}

export interface LootGame {
  start: () => void
  /** Throws the plate at a point of the canvas, in CSS pixels. */
  throwAt: (x: number, y: number) => void
  /** Throws it at whoever runs (for the keyboard). */
  throwAhead: () => void
  setCamera: (video: HTMLVideoElement | null) => void
  destroy: () => void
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
 * Catch the runners: four levels in one minute, over the camera's picture or a
 * drawn street. Give the canvas a size with CSS; `start` begins the minute.
 */
export async function createLootGame(canvas: HTMLCanvasElement, hooks: LootGameHooks, calm: boolean): Promise<LootGame> {
  const g = canvas.getContext('2d')!
  const plate = await loadRig()
  const street = createStreet()
  let feel = createFaces()

  let W = 0
  let H = 0
  let K = 1
  let ground = 0
  const fit = () => {
    const ratio = Math.min(window.devicePixelRatio || 1, 2)
    W = canvas.clientWidth
    H = canvas.clientHeight
    canvas.width = Math.round(W * ratio)
    canvas.height = Math.round(H * ratio)
    g.setTransform(ratio, 0, 0, ratio, 0, 0)
    // Not too small on a tall phone, not too big on a wide screen.
    K = Math.min((H * 0.5) / 430, W / 620) * 0.92
    ground = H * 0.8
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

  // The level on stage.
  let at = 0
  let state: 'run' | 'wobble' | 'down' = 'run'
  let x = 0
  let hitsLeft = 1
  let since = 0
  let age = 0
  let teaseAt: number | null = null
  let teasing = 0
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
  const halfWidth = () => (level().car ? 330 : level().who.length > 1 ? 340 : 200) * K

  function say(next: LineKey, seconds = 1.9) {
    line = next
    lineFor = seconds
    if (phase === 'play') hooks.onLine(next)
  }

  function enter(n: number) {
    at = n
    state = 'run'
    hitsLeft = level().hits
    x = -halfWidth()
    since = 0
    age = 0
    teaseAt = null
    teasing = 0
    gloat = 0
    feel = createFaces()
    say(level().start, 2.4)
    if (phase === 'play') hooks.onLevel(n + 1)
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
        y: ground - 4,
        vx: (-40 - Math.random() * 50) * way,
        vy: -20 - Math.random() * 40,
        r: (7 + Math.random() * 9) * K * 1.6,
        t: 0,
      })
  }

  const place = (px: number, py: number, s: number, paint: () => void) => {
    g.save()
    g.translate(px, py)
    g.scale(s, s)
    paint()
    g.restore()
  }

  function backdrop() {
    if (!camera || camera.readyState < 2) return street(g, W, H, ground, K)
    const r = Math.max(W / camera.videoWidth, H / camera.videoHeight)
    const w = camera.videoWidth * r
    const h = camera.videoHeight * r
    g.drawImage(camera, (W - w) / 2, (H - h) / 2, w, h)
  }

  /** Two of them, hand in hand. */
  function holdHands(t: number): [Pose, Pose] {
    const a = loco('samosa', t, 'jog')
    const b = loco('chai', t + 0.07, 'jog')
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
    if (threatened) return i ? 'shock' : 'fear'
    if (gloat > 0 || teasing > 0.5) return 'laugh'
    if (level().car) return i ? 'angry' : 'happy'
    return i ? 'happy' : 'smirk'
  }

  function runners(dt: number) {
    const v = level()
    since += dt
    age += dt
    gloat = Math.max(0, gloat - dt)
    lineFor -= dt
    if (lineFor <= 0) line = null
    const pace = v.car ? 330 * K : speed(v.gait) * K * (v.gait === 'walk' ? 1.15 : 0.72)

    // The samosa stops in the middle to tease, once per crossing: the best moment to throw.
    if (!v.car && !v.jumps && state === 'run' && teaseAt === null && x > W * 0.42) {
      teaseAt = age
      say('samosa-tease', 1.6)
    }
    const stops = teaseAt !== null && state === 'run' && age - teaseAt < 1.7
    teasing += ((stops ? 1 : 0) - teasing) * (1 - Math.exp(-dt * 11))

    let jump = 0
    if (v.jumps && state === 'run') {
      const u = (age % 1.7) / 0.72
      if (u < 1) jump = Math.sin(Math.PI * u) * 150
      lift = jump
    }
    if (state === 'run') {
      const step = pace * dt * (1 - teasing)
      x += step
      turn += step / (42 * K)
      if (x > W + halfWidth()) {
        x = -halfWidth()
        teaseAt = null
        if (phase === 'idle') enter((at + 1) % LEVELS.length)
        else say(v.jumps ? 'chai-escape' : v.start)
      }
    }

    // Hit at the edge: they roll into view, so the fall is seen.
    if (state === 'down') {
      const edge = Math.min(W / 2, halfWidth() * 0.95)
      x += (CL(x, edge, W - edge) - x) * (1 - Math.exp(-dt * 7))
    }

    // All of them look at the plate that comes.
    const threatened = flying !== null && Math.abs(flying.x - x) < 430 * K
    const eyeX = flying ? CL((LP(W / 2, flying.x, flying.t) - x) / (260 * K), -1, 1) : 0.5
    const eyeY = flying ? 0.7 - flying.t * 0.9 : 0
    const faces = v.who.map((_, i) =>
      feel(`${i}`, moodOf(i, threatened), eyeX, eyeY, dt, line !== null && state === 'run' && !threatened && (v.who.length < 2 || age % 2.4 < 1.2 === (i === 0))),
    )

    if (v.car) car(dt, pace, faces)
    else {
      const t = v.gait === 'walk' ? clock * 1.15 : clock * 0.72
      const shift = (i: number) => (v.who.length > 1 ? (i ? APART : -APART) * K : 0)
      if (state === 'run') {
        const poses = v.who.length > 1 ? holdHands(t) : [loco(v.who[0], t, v.gait)]
        poses.forEach((run, i) => {
          const k = v.who[i]!
          const p = teasing > 0.01 ? blendPose(run, tease(k, clock + i * 0.3), teasing) : run
          p.f = faces[i]
          place(x + shift(i), ground, K, () => {
            shadow(g, p.x, 120, p.air + jump)
            g.translate(0, -jump)
            drawRunner(g, k, p)
          })
        })
        const beat = Math.floor((poses[0].ph ?? 0) * 2)
        if (beat !== foot) {
          foot = beat
          if (teasing < 0.3 && !jump && x > 0 && x < W) {
            if (v.gait !== 'walk') puff(x - 20 * K, 2)
            if (phase === 'play') hooks.onStep(v.gait === 'walk')
          }
        }
      } else
        v.who.forEach((k, i) => {
          const p = fall(k, CL(since - i * 0.16, 0, 2.1), clock)
          p.f = faces[i]
          place(x + shift(i), ground - lift * K * Math.max(0, 1 - since / 0.5), K, () => {
            shadow(g, p.x, 120, p.air)
            drawRunner(g, k, p)
          })
        })
    }

    if (state === 'down' && since > (v.car ? 2.9 : 1.9)) {
      if (at < LEVELS.length - 1) enter(at + 1)
      else if (phase === 'play') end(true)
    }
    return jump
  }

  function car(dt: number, pace: number, faces: ReturnType<typeof feel>[]) {
    const who = level().who as [RunnerKey, RunnerKey]
    const rolls = state === 'wobble' ? 0.5 : state === 'down' ? Math.max(0, 1 - since / 0.7) : 0
    x += pace * rolls * dt
    turn += (pace * rolls * dt) / (42 * K)
    if (state === 'wobble' && since > 0.7) state = 'run'
    const out = state === 'down' && since > 0.75
    place(x, ground, K, () =>
      drawCar(g, {
        T: clock,
        a: turn,
        f: faces,
        who,
        out,
        br: state === 'down' && since < 0.9 ? 1 : 0,
        pitch:
          state === 'wobble'
            ? Math.sin(clock * 26) * 0.05
            : state === 'down'
              ? KF(since, [[0, 0], [0.25, 0.09], [0.7, 0.07], [0.95, -0.03], [1.2, 0]])
              : 0,
      }),
    )
    if (!out) return
    // They tumble out, one to each side.
    const near = W < 600
    who.forEach((k, i) => {
      const u = since - 0.75 - i * 0.18
      const q = CL(u / 0.5, 0, 1)
      const p = fall(k, Math.max(0.02, u), clock)
      p.f = faces[i]
      place(
        x + LP(i ? 40 : -90, i ? 310 : -300, SM(q)) * K * (near ? 0.62 : 1),
        ground - KF(u, [[0, 90], [0.22, 150], [0.5, 0]]) * K,
        K * LP(0.6, near ? 0.64 : 0.86, q),
        () => {
          if (q >= 1) shadow(g, p.x, 120, 0)
          drawRunner(g, k, p)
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

  function land(target: { x: number; y: number }, jump: number) {
    const v = level()
    const reach = (v.car ? 290 : v.who.length > 1 ? 320 : 165) * K
    const middle = ground - (v.car ? 170 : 190) * K - jump * K
    const off = Math.abs(target.x - x)
    const hit = state === 'run' && off < reach && Math.abs(target.y - middle) < (v.car ? 235 : 220) * K
    if (!hit) {
      inARow = 0
      if (state !== 'run') return
      gloat = 1.3
      say(off < reach * 1.7 ? 'samosa-near' : 'samosa-miss', 1.3)
      hooks.onMiss()
      return
    }
    inARow++
    hitsLeft--
    since = 0
    gloat = 0
    hooks.onHit()
    state = hitsLeft > 0 ? 'wobble' : 'down'
    if (state === 'down') {
      caught += v.who.length
      if (at === LEVELS.length - 1) slow = 0.9
    }
    say(state === 'wobble' ? 'burger-wobble' : v.hit, 1.4)
    freeze = 0.09
    shake = calm ? 0 : 1
    star = {
      x: x + (x > W * 0.6 ? -1 : 1) * (v.car ? 330 : v.who.length > 1 ? 390 : 260) * K,
      y: ground - 330 * K,
      t: 0,
      text: hooks.bang(inARow),
    }
    puff(x, 7, -1)
  }

  function bubble(text: string, px: number, py: number) {
    const size = W < 600 ? 17 : 20
    g.font = `800 ${size}px ${FONT}`
    const w = g.measureText(text).width + 28
    const h = size + 20
    const bx = CL(px - w / 2, 10, Math.max(10, W - w - 10))
    const by = Math.max(84, py - h)
    g.fillStyle = '#fff'
    g.strokeStyle = '#16232a22'
    g.lineWidth = 2
    g.beginPath()
    g.roundRect(bx, by, w, h, 15)
    g.fill()
    g.stroke()
    const tail = CL(px, bx + 18, bx + w - 18)
    g.beginPath()
    g.moveTo(tail - 8, by + h - 1)
    g.lineTo(tail + 8, by + h - 1)
    g.lineTo(tail, by + h + 10)
    g.fill()
    g.fillStyle = '#16232a'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(text, bx + w / 2, by + h / 2 + 1)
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
    const jump = phase === 'over' ? 0 : runners(dt)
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
      if (line) bubble(hooks.words(line), x, ground - (level().car ? 400 : 440) * K - jump * K)
      if (flying) {
        flying.t += dt / FLIGHT
        const u = CL(flying.t, 0, 1)
        drawPlate(LP(W / 2, flying.x, u), LP(H + 20, flying.y, u) - 90 * K * Math.sin(Math.PI * u), u * 9, LP(1.25, 0.8, u))
        if (u >= 1) {
          const target = flying
          flying = null
          land(target, jump)
        }
      } else if (state === 'run') drawPlate(W / 2, H - 40 * K, 0, 1.3)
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
    if (phase !== 'play' || flying || state !== 'run') return
    flying = { x: px, y: py, t: 0 }
    hooks.onThrow()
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
      hooks.onSeconds(PLAY_SECONDS)
      enter(0)
    },
    throwAt,
    throwAhead() {
      const v = level()
      const pace = v.car ? 330 : speed(v.gait) * (v.gait === 'walk' ? 1.15 : 0.72)
      throwAt(x + pace * K * FLIGHT * (1 - teasing), ground - 190 * K)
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
