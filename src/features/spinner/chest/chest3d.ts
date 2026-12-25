/**
 * The 3D treasure chest: wood planks, gold bands, a red padlock and its key,
 * all drawn in code (no model file to download). Every pose is worked out from
 * the time alone. Loaded only when a box is about to show (TreasureChest).
 *
 * Kept light for cheap phones: still parts are joined into one piece per
 * material, the graphics are prepared off the main thread before the box drops
 * in, and a phone that still can not keep up gets a simpler picture, then none.
 */
import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export interface Chest {
  /** Turn the key and open; `onPrize` runs when the prize should rise out. */
  open: (onPrize: () => void) => void
  /** Rock the locked box once, as if someone shook it. */
  shake: () => void
  dispose: () => void
}

/** Moments worth a sound or a buzz. */
export type ChestMoment = 'land' | 'rattle' | 'turn' | 'unlock'

/** A frame slower than this (ms) looks stuck; so many of them in a row and the picture is made simpler. */
const SLOW_MS = 45
const SLOW_FRAMES = 6

/** Lets the page draw and hear taps before the next piece of work. */
const breathe = () => new Promise<void>((next) => setTimeout(next))

/**
 * Draws the chest on `canvas`. Fails on a phone without real 3D graphics.
 * `onFail` runs when the box can not go on: too slow even when simple, or the
 * phone took the graphics away.
 */
export async function makeChest(canvas: HTMLCanvasElement, still: boolean, onMoment?: (m: ChestMoment) => void, onFail?: () => void): Promise<Chest> {
  const W = 3, H = 1.3, D = 2
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: (devicePixelRatio || 1) < 2, failIfMajorPerformanceCaveat: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5))
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.15
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(31, 1, 0.1, 50)
  cam.position.set(0, 3.5, 10.4); cam.lookAt(0, 1.45, 0)

  await breathe()
  // Soft boxes around the chest, only for the metal to reflect.
  const room = new T.Scene(); room.background = new T.Color(0x6b4a2c)
  const panel = (c: number, k: number, x: number, y: number, z: number, w: number, h: number) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m) }
  panel(0xfff2d8, 9, -5, 5, 5, 4, 4); panel(0xffd9a0, 5, 6, 2, 3, 2, 6); panel(0xb78cff, 4, 0, 3, -7, 9, 3); panel(0xffdf9e, 2.6, 0, 1.5, 9, 14, 5); panel(0x5a3010, 2, 0, -5, 2, 9, 9)
  const pmrem = new T.PMREMGenerator(renderer), env = pmrem.fromScene(room, 0.03)
  scene.environment = env.texture

  const sun = new T.DirectionalLight(0xfff0d4, 2.6); sun.position.set(-4, 8, 6); sun.castShadow = true
  sun.shadow.mapSize.set(512, 512); sun.shadow.radius = 4; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03
  Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 5, bottom: -3 }); scene.add(sun)
  const inner = new T.PointLight(0xffc34d, 0, 9, 1.6); inner.position.set(0, H + 0.25, 0.1)

  await breathe()
  // ---- materials
  function woodTexture() {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const g = c.getContext('2d')!
    g.fillStyle = '#8a4b20'; g.fillRect(0, 0, 1024, 256)
    for (let i = 0; i < 190; i++) {
      const y = Math.random() * 256, a = 2 + Math.random() * 7, p = Math.random() * 6
      g.strokeStyle = Math.random() < 0.6 ? `rgba(52,22,6,${0.1 + Math.random() * 0.28})` : `rgba(214,136,68,${0.08 + Math.random() * 0.2})`
      g.lineWidth = 0.6 + Math.random() * 2.6; g.beginPath()
      for (let x = 0; x <= 1024; x += 32) g.lineTo(x, y + Math.sin((x / 1024) * Math.PI * 2 + p) * a)
      g.stroke()
    }
    for (const [x, y] of [[210, 70], [690, 180]]) for (let r = 22; r > 2; r -= 4) { g.strokeStyle = 'rgba(44,18,5,.45)'; g.lineWidth = 2; g.beginPath(); g.ellipse(x, y, r * 1.9, r * 0.7, 0, 0, 7); g.stroke() }
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.repeat.set(0.34, 0.8)
    return t
  }
  const map = woodTexture()
  const woods = [0xffffff, 0xe9d2c0, 0xffe9d2].map((color) => new T.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 2, color, roughness: 0.55, envMapIntensity: 0.55 }))
  const dark = new T.MeshStandardMaterial({ color: 0x3a1a0a, roughness: 0.9, envMapIntensity: 0.2 })
  const gold = new T.MeshStandardMaterial({ color: 0xffc23a, metalness: 0.92, roughness: 0.3, emissive: 0x7a4300, emissiveIntensity: 0.35 })
  const red = new T.MeshStandardMaterial({ color: 0xc81e2c, metalness: 0.45, roughness: 0.24 })
  const steel = new T.MeshStandardMaterial({ color: 0xe3e6ee, metalness: 1, roughness: 0.18 })
  const black = new T.MeshBasicMaterial({ color: 0x140606 })

  const add = (to: T.Object3D, geo: T.BufferGeometry, mat: T.Material, x = 0, y = 0, z = 0) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; to.add(m); return m }
  // A box with rounded edges: they catch the light like worn wood and cast metal.
  function rbox(w: number, h: number, d: number, r = 0.03) {
    const s = new T.Shape(), a = w / 2 - r, b = h / 2 - r
    s.moveTo(-a, -b); s.lineTo(a, -b); s.lineTo(a, b); s.lineTo(-a, b); s.closePath()
    const g = new T.ExtrudeGeometry(s, { depth: d - 2 * r, bevelEnabled: true, bevelSize: r, bevelThickness: r, bevelSegments: 2 })
    g.translate(0, 0, -(d / 2 - r)); return g
  }

  const all = new T.Group(), chest = new T.Group(), lid = new T.Group(), lock = new T.Group(), shackle = new T.Group(), key = new T.Group()
  scene.add(all); all.add(chest); chest.add(lid, lock, key, inner); lid.position.set(0, H, -D / 2)

  // ---- body: three planks a side
  for (let i = 0; i < 3; i++) {
    const h = H / 3, y = h * (i + 0.5)
    add(chest, rbox(W, h - 0.015, 0.14), woods[i], 0, y, D / 2 - 0.07); add(chest, rbox(W, h - 0.015, 0.14), woods[(i + 1) % 3], 0, y, -D / 2 + 0.07)
    for (const s of [-1, 1]) { const m = add(chest, rbox(D - 0.1, h - 0.015, 0.14), woods[(i + 2) % 3], s * (W / 2 - 0.07), y, 0); m.rotation.y = Math.PI / 2 }
  }
  add(chest, rbox(W - 0.1, 0.12, D - 0.1), dark, 0, 0.08, 0)

  // ---- lid: planks laid round an arch. Its own origin is the hinge.
  const RY = 0.86, RZ = D / 2, N = 7, arch = (a: number, o = 0) => [(RZ + o) * Math.cos(a), (RY + o) * Math.sin(a)]
  for (let i = 0; i < N; i++) {
    const [z1, y1] = arch((Math.PI * i) / N, -0.06), [z2, y2] = arch((Math.PI * (i + 1)) / N, -0.06), len = Math.hypot(z2 - z1, y2 - y1)
    const m = add(lid, rbox(W, len + 0.03, 0.13), woods[i % 3], 0, (y1 + y2) / 2, D / 2 + (z1 + z2) / 2)
    m.rotation.x = Math.atan2(z2 - z1, y2 - y1)
  }
  function halfDisc(o: number, inside: number | null, depth: number) {
    const s = new T.Shape(); s.absellipse(0, 0, RZ + o, RY + o, 0, Math.PI, false)
    if (inside === null) s.closePath(); else { s.lineTo(-(RZ + inside), 0); s.absellipse(0, 0, RZ + inside, RY + inside, Math.PI, 0, true); s.closePath() }
    const g = new T.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 1, curveSegments: 24 })
    g.translate(0, 0, -depth / 2); g.rotateY(Math.PI / 2); return g
  }
  for (const s of [-1, 1]) add(lid, halfDisc(-0.06, null, 0.1), woods[1], s * (W / 2 - 0.09), 0, D / 2)

  await breathe()
  // ---- gold bands, rims, corners, rivets
  const rivet = (to: T.Object3D, x: number, y: number, z: number) => add(to, new T.SphereGeometry(0.045, 10, 8), gold, x, y, z)
  for (const x of [-1.36, -0.72, 0.72, 1.36]) {
    add(lid, halfDisc(0.055, -0.02, 0.2), gold, x, 0, D / 2)
    add(chest, rbox(0.23, H, 0.07, 0.02), gold, x, H / 2, D / 2 + 0.02); add(chest, rbox(0.23, H, 0.07, 0.02), gold, x, H / 2, -D / 2 - 0.02)
    for (const y of [0.32, 0.65, 0.98]) rivet(chest, x, y, D / 2 + 0.06)
    for (const a of [0.35, 0.8, 1.25, 1.7]) { const [z, y] = arch(a, 0.07); rivet(lid, x, y, D / 2 + z) }
  }
  for (const y of [0.09, H - 0.08]) {
    for (const s of [-1, 1]) { add(chest, rbox(W + 0.12, 0.17, 0.07, 0.02), gold, 0, y, s * (D / 2 + 0.03)); const m = add(chest, rbox(D + 0.1, 0.17, 0.07, 0.02), gold, s * (W / 2 + 0.03), y, 0); m.rotation.y = Math.PI / 2 }
  }
  for (const s of [-1, 1]) { add(lid, rbox(W + 0.12, 0.15, 0.07, 0.02), gold, 0, 0.08, D / 2 + s * (D / 2 + 0.03)); const m = add(lid, rbox(D + 0.1, 0.15, 0.07, 0.02), gold, s * (W / 2 + 0.03), 0.08, D / 2); m.rotation.y = Math.PI / 2 }
  // Hasp: hangs from the lid over the staple that holds the lock.
  add(lid, rbox(0.5, 0.62, 0.07, 0.025), gold, 0, 0.12, D + 0.09)
  for (const x of [-0.16, 0.16]) rivet(lid, x, 0.33, D + 0.13)
  const staple = add(chest, new T.TorusGeometry(0.12, 0.035, 12, 28), gold, 0, H - 0.1, D / 2 + 0.17); staple.rotation.y = Math.PI / 2

  await breathe()
  // ---- padlock
  const LY = H - 0.5, LZ = D / 2 + 0.32
  add(lock, rbox(0.72, 0.62, 0.28, 0.06), red); add(lock, rbox(0.76, 0.1, 0.31, 0.03), gold, 0, 0.24, 0); add(lock, rbox(0.76, 0.1, 0.31, 0.03), gold, 0, -0.24, 0)
  const plate = add(lock, new T.CylinderGeometry(0.16, 0.16, 0.03, 32), gold, 0, 0, 0.145); plate.rotation.x = Math.PI / 2
  add(lock, new T.CircleGeometry(0.055, 24), black, 0, 0.03, 0.163).castShadow = false
  add(lock, new T.PlaneGeometry(0.05, 0.13), black, 0, -0.035, 0.163).castShadow = false
  add(shackle, new T.TorusGeometry(0.2, 0.055, 14, 32, Math.PI), steel, 0, 0.2, 0)
  for (const x of [-0.2, 0.2]) add(shackle, new T.CylinderGeometry(0.055, 0.055, 0.32, 16), steel, x, 0.06, 0)
  shackle.position.y = 0.26; lock.add(shackle)

  // ---- key: its tip is the origin, the shaft runs towards the viewer
  const shaft = add(key, new T.CylinderGeometry(0.052, 0.052, 1, 18), gold, 0, 0, 0.42); shaft.rotation.x = Math.PI / 2
  for (const [z, h] of [[0.04, 0.2], [0.15, 0.13], [0.26, 0.2]]) add(key, rbox(0.05, h, 0.075, 0.012), gold, 0, -h / 2 - 0.02, z)
  for (const z of [0.72, 0.84]) { add(key, new T.TorusGeometry(0.075, 0.03, 10, 24), gold, 0, 0, z) }
  const bow = new T.Group(); bow.position.z = 1.14; bow.rotation.y = Math.PI / 2; key.add(bow)
  for (let i = 0; i < 3; i++) { const a = (i - 1) * 1.75; add(bow, new T.TorusGeometry(0.135, 0.045, 12, 28), gold, -Math.cos(a) * 0.17, Math.sin(a) * 0.19, 0) }
  add(bow, new T.SphereGeometry(0.075, 18, 14), red)

  // ---- join what never moves on its own: one piece per material in each moving part
  const moving = new Set<T.Object3D>([all, chest, lid, lock, shackle, key])
  for (const part of [chest, lid, lock, shackle, key]) {
    const byMat = new Map<T.Material, T.BufferGeometry[]>()
    const used: T.Object3D[] = []
    const collect = (o: T.Object3D, at: T.Matrix4) => {
      for (const child of o.children) {
        if (moving.has(child) || child instanceof T.Light) continue
        child.updateMatrix()
        const m = at.clone().multiply(child.matrix)
        if (child instanceof T.Mesh) {
          const own = child.geometry as T.BufferGeometry, geo = own.index ? own.toNonIndexed() : own.clone()
          const mat = child.material as T.Material
          byMat.set(mat, [...(byMat.get(mat) ?? []), geo.applyMatrix4(m)])
          own.dispose()
        } else collect(child, m)
        if (o === part) used.push(child)
      }
    }
    await breathe()
    collect(part, new T.Matrix4())
    part.remove(...used)
    for (const [mat, geos] of byMat) {
      const one = add(part, mergeGeometries(geos), mat)
      one.castShadow = mat !== black
      geos.forEach((g) => g.dispose())
    }
  }

  await breathe()
  // ---- treasure, burst, light
  const coin = new T.CylinderGeometry(0.17, 0.17, 0.045, 26), dummy = new T.Object3D(), rnd = (a: number, b: number) => a + Math.random() * (b - a)
  const pile = new T.InstancedMesh(coin, gold, 130)
  for (let i = 0; i < 130; i++) { const a = Math.random() * 7, r = Math.sqrt(Math.random()); dummy.position.set(Math.cos(a) * r * 1.22, 0.72 + (1 - r * r) * 0.42 + rnd(-0.06, 0.06), Math.sin(a) * r * 0.74); dummy.rotation.set(rnd(-0.6, 0.6), rnd(0, 6), rnd(-0.6, 0.6)); dummy.updateMatrix(); pile.setMatrixAt(i, dummy.matrix) }
  chest.add(pile)
  const FLY = 34, fly = new T.InstancedMesh(coin, gold, FLY), flights = Array.from({ length: FLY }, () => ({ at: rnd(0, 0.55), x: rnd(-1.5, 1.5), y: rnd(4.2, 6.6), z: rnd(0.2, 2), s: rnd(5, 12), r: rnd(0, 6) }))
  fly.frustumCulled = false; scene.add(fly)
  const BITS = 130, bits = new T.InstancedMesh(new T.PlaneGeometry(0.13, 0.085), new T.MeshBasicMaterial({ side: T.DoubleSide, toneMapped: false }), BITS)
  const cols = [0xe23744, 0xffd66b, 0x7c3aed, 0x22c55e, 0x38bdf8, 0xffffff].map((c) => new T.Color(c))
  const falls = Array.from({ length: BITS }, (_, i) => { bits.setColorAt(i, cols[i % 6]); return { at: rnd(0, 0.35), x: rnd(-3.2, 3.2), y: rnd(3.2, 8), z: rnd(-0.5, 3), s: rnd(3, 9), r: rnd(0, 6) } })
  bits.frustumCulled = false; scene.add(bits)
  const glowTex = (draw: (g: CanvasRenderingContext2D) => void) => { const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d')!; g.translate(256, 256); draw(g); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t }
  const light = (map: T.Texture, size: number, additive = false) => { const m = new T.Mesh(new T.PlaneGeometry(size, size), new T.MeshBasicMaterial({ map, transparent: true, blending: additive ? T.AdditiveBlending : T.NormalBlending, depthWrite: false, toneMapped: false, opacity: 0 })); scene.add(m); return m }
  const fade = (g: CanvasRenderingContext2D, r: number, a: number) => { const f = g.createRadialGradient(0, 0, 0, 0, 0, r); f.addColorStop(0, `rgba(255,206,84,${a})`); f.addColorStop(0.9, 'rgba(255,170,40,0)'); return f }
  const rays = light(glowTex((g) => { g.fillStyle = fade(g, 256, 0.75); for (let i = 0; i < 14; i++) { g.rotate(Math.PI / 7); g.beginPath(); g.moveTo(0, 0); g.lineTo(256, -20 - (i % 3) * 9); g.lineTo(256, 20 + (i % 3) * 9); g.fill() } }), 9)
  rays.position.set(0, 1.9, -2.2)
  const halo = light(glowTex((g) => { g.fillStyle = fade(g, 256, 1); g.fillRect(-256, -256, 512, 512) }), 5.4, true); halo.position.set(0, 1.55, 0.2)
  const floor = new T.Mesh(new T.PlaneGeometry(20, 20), new T.ShadowMaterial({ opacity: 0.45 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor)

  // ---- time
  const seg = (t: number, a: number, b: number) => Math.min(1, Math.max(0, (t - a) / (b - a))), mix = (a: number, b: number, k: number) => a + (b - a) * k
  const soft = (k: number) => k * k * (3 - 2 * k)
  const back = (k: number) => 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2
  const bounce = (k: number) => { const n = 7.5625, d = 2.75; return k < 1 / d ? n * k * k : k < 2 / d ? n * (k -= 1.5 / d) * k + 0.75 : k < 2.5 / d ? n * (k -= 2.25 / d) * k + 0.9375 : n * (k -= 2.625 / d) * k + 0.984375 }
  const TURN = 1.25, POP = 1.75, LIFT = 2.25, PRIZE = 2.95, END = 6.4, SHAKE = 0.75, FIRST_RATTLE = 1.4

  /** The whole picture: s seconds since the box appeared, t since it began to open (or -1), h since it was last shaken. */
  function pose(s: number, t: number, h = SHAKE) {
    const shook = t < 0 && h < SHAKE ? Math.sin(h * 40) * (1 - h / SHAKE) ** 1.5 : 0
    all.position.set(shook * 0.13, mix(6, 0, bounce(seg(s, 0, 0.9))) + Math.abs(shook) * 0.12, 0)
    const rattle = t < 0 ? Math.max(0, Math.sin(((s - 1.2) % 2.6) * 24)) * (((s - 1.2) % 2.6) < 0.5 && s > 1.4 ? 1 : 0) : 0
    const heave = t > LIFT - 0.45 && t < LIFT ? Math.sin(t * 62) * 0.02 : 0
    chest.rotation.set(0, mix(-0.5, -0.12, soft(seg(t, POP, LIFT + 0.7))) + (t < 0 ? Math.sin(s * 0.9) * 0.1 : 0), rattle * 0.018 + heave + shook * 0.075)
    const squash = Math.sin(seg(s, 0.32, 0.55) * Math.PI) * 0.05; chest.scale.set(1 + squash, 1 - squash, 1 + squash)
    // The key comes in, goes in, turns.
    key.visible = t >= 0 && t < LIFT + 0.5
    const come = soft(seg(t, 0, 0.8)), push = soft(seg(t, 0.85, 1.15)), turn = back(seg(t, TURN, TURN + 0.4)), drop = Math.max(0, t - POP - 0.2)
    lock.position.set(drop * 0.5, LY - 4.6 * drop * drop, LZ + drop * 1.5); lock.rotation.set(drop * 2.2, 0, rattle * 0.16 + shook * 0.55 - drop * 1.6)
    shackle.position.y = 0.26 + 0.14 * back(seg(t, POP - 0.12, POP + 0.12)); shackle.rotation.y = 0.9 * soft(seg(t, POP, POP + 0.25))
    lock.visible = lock.position.y > -3
    key.position.set(mix(2.3, 0, come) + lock.position.x, mix(LY + 2.1, LY, come) + (lock.position.y - LY), LZ + mix(1.5, mix(0.5, -0.02, push), come) + drop * 1.5)
    key.rotation.set(drop * 2.2, mix(1.5, 0, come), mix(-3, 0, come) - (turn * Math.PI) / 2 - drop * 1.6); key.scale.setScalar(1.15)
    // Lid, light, coins, confetti.
    lid.rotation.x = -1.92 * back(seg(t, LIFT, LIFT + 0.75)) - Math.abs(heave) * 1.4
    const lit = soft(seg(t, LIFT, LIFT + 0.5)); inner.intensity = lit * 26
    halo.material.opacity = lit * 0.45; rays.material.opacity = soft(seg(t, LIFT + 0.1, LIFT + 1)) * 0.7; rays.rotation.z = s * 0.18
    flights.forEach((f, i) => {
      const k = t - LIFT - 0.12 - f.at, y = H - 0.2 + f.y * k - 5.4 * k * k
      if (k < 0 || y < -0.4) dummy.scale.setScalar(0); else dummy.scale.setScalar(1)
      dummy.position.set(f.x * k * 1.1, y, 0.2 + f.z * k); dummy.rotation.set(f.r + f.s * k, f.r, f.s * k * 0.6); dummy.updateMatrix(); fly.setMatrixAt(i, dummy.matrix)
    }); fly.instanceMatrix.needsUpdate = true
    falls.forEach((f, i) => {
      const k = t - LIFT - 0.2 - f.at, slow = (1 - Math.exp(-1.9 * Math.max(0, k))) / 1.9
      dummy.scale.setScalar(k < 0 ? 0 : 1); dummy.position.set(f.x * slow * 1.5 + Math.sin(k * 3 + f.r) * 0.12, H + f.y * slow - 0.9 * Math.max(0, k) ** 1.35, 0.4 + f.z * slow); dummy.rotation.set(f.s * k, f.r + k * 2, f.r); dummy.updateMatrix(); bits.setMatrixAt(i, dummy.matrix)
    }); bits.instanceMatrix.needsUpdate = true
  }

  // Whatever shape the canvas has, the open chest fits: 2.45 units each side, 2.7 up and down.
  const FAR = cam.position.distanceTo(new T.Vector3(0, 1.45, 0))
  function size() {
    const w = canvas.clientWidth, h = canvas.clientHeight
    if (!w || !h) return
    renderer.setSize(w, h, false)
    cam.aspect = w / h
    cam.fov = (Math.atan(Math.max(2.7, 2.45 / cam.aspect) / FAR) * 360) / Math.PI
    cam.updateProjectionMatrix()
    if (still) renderer.render(scene, cam)
  }

  let born = performance.now(), raf = 0, opened = 0, shaken = -Infinity, done: (() => void) | null = null
  const cues: [ChestMoment, () => number][] = [
    ['land', () => (performance.now() - born) / 1000 - 0.33],
    ['rattle', () => (performance.now() - born) / 1000 - FIRST_RATTLE],
    ['turn', () => (opened ? (performance.now() - opened) / 1000 - TURN : -1)],
    ['unlock', () => (opened ? (performance.now() - opened) / 1000 - POP : -1)],
  ]
  // Too slow for this phone: first a simpler picture, then none at all.
  let last = 0, slow = 0, simple = false, over = false
  function fail() {
    if (over) return
    over = true
    cancelAnimationFrame(raf)
    onFail?.()
  }
  function watch(now: number) {
    const took = now - last
    last = now
    // A long gap is the page having been away, not the drawing.
    if (took > 1000) return
    slow = took > SLOW_MS ? slow + 1 : 0
    if (slow < SLOW_FRAMES) return
    slow = 0
    if (simple) return fail()
    simple = true
    renderer.shadowMap.enabled = sun.castShadow = false
    renderer.setPixelRatio(1)
    size()
  }

  function frame(now: number) {
    watch(now)
    if (over) return
    // The first frame's clock can be a moment behind.
    pose(Math.max(0, now - born) / 1000, opened ? Math.max(0, now - opened) / 1000 : -1, Math.max(0, now - shaken) / 1000)
    renderer.render(scene, cam)
    if (cues.length && cues[0][1]() >= 0) {
      const cue = cues.shift()![0]
      if (cue !== 'rattle' || !opened) onMoment?.(cue)
    }
    if (done && now - opened >= PRIZE * 1000) {
      const prize = done
      done = null
      prize()
    }
    raf = requestAnimationFrame(frame)
  }

  if (still) pose(1.2, -1)
  const ro = new ResizeObserver(size)
  ro.observe(canvas)
  size()
  const lost = (e: Event) => {
    e.preventDefault()
    fail()
  }
  canvas.addEventListener('webglcontextlost', lost)
  if (!still) {
    // The slow part of a first picture is preparing the graphics: let the phone do that in the background.
    pose(0, -1)
    void renderer.compileAsync(scene, cam).catch(() => undefined).then(() => {
      if (over) return
      born = last = performance.now()
      if (opened) opened = born
      raf = requestAnimationFrame(frame)
    })
  }

  return {
    open(onPrize) {
      if (still) {
        pose(3, END)
        renderer.render(scene, cam)
        onPrize()
        return
      }
      done = onPrize
      opened = performance.now()
    },
    shake() {
      shaken = performance.now()
    },
    dispose() {
      over = true
      canvas.removeEventListener('webglcontextlost', lost)
      cancelAnimationFrame(raf)
      ro.disconnect()
      done = null
      for (const root of [scene, room]) {
        root.traverse((o) => {
          if (!(o instanceof T.Mesh)) return
          ;(o.geometry as T.BufferGeometry).dispose()
          for (const m of [o.material as T.Material | T.Material[]].flat()) {
            ;(m as T.MeshStandardMaterial).map?.dispose()
            m.dispose()
          }
        })
      }
      env.dispose()
      pmrem.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
}
