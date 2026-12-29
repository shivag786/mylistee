/**
 * The shop's logo on the printed bill: black dots on white paper, made from
 * any picture once and kept with the bill's design, so every device prints
 * the same one.
 */
import { rasterCommand } from './rasterText'

/** `bits`: base64, one bit a dot (1 = black), each row padded to whole bytes. */
export interface BillLogo {
  w: number
  h: number
  bits: string
}

export type LineSize = 1 | 2 | 3
export type LineAlign = 'L' | 'C' | 'R'

/** The saved logo's longest side in dots (40 mm on paper): the server's limit too. */
export const LOGO_MAX = 320
/** Small, medium and large, as parts of the saved logo. */
const SCALE: Record<LineSize, number> = { 1: 0.5, 2: 0.75, 3: 1 }
export const DOTS_PER_MM = 8

interface Dots {
  w: number
  h: number
  bytes: Uint8Array
}

/** Grey to black dots, spreading each dot's error so shades still show. */
function dither(grey: Float32Array, w: number, h: number): Dots {
  const row = Math.ceil(w / 8)
  const bytes = new Uint8Array(row * h)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      const black = grey[i] < 128
      const rest = (grey[i] - (black ? 0 : 255)) / 16
      if (black) bytes[y * row + (x >> 3)] |= 0x80 >> (x & 7)
      if (x + 1 < w) grey[i + 1] += rest * 7
      if (y + 1 < h) {
        if (x > 0) grey[i + w - 1] += rest * 3
        grey[i + w] += rest * 5
        if (x + 1 < w) grey[i + w + 1] += rest
      }
    }
  }
  return { w, h, bytes }
}

function open(logo: BillLogo): Dots {
  return { w: logo.w, h: logo.h, bytes: Uint8Array.from(atob(logo.bits), (c) => c.charCodeAt(0)) }
}

/** The logo's dots at a size: each new dot is the shade of the ones it covers. */
export function logoDots(logo: BillLogo, size: LineSize): Dots {
  const from = open(logo)
  if (SCALE[size] === 1) return from
  const w = Math.max(1, Math.round(from.w * SCALE[size]))
  const h = Math.max(1, Math.round(from.h * SCALE[size]))
  const row = Math.ceil(from.w / 8)
  const grey = new Float32Array(w * h)
  for (let y = 0; y < h; y++) {
    const y0 = Math.floor((y * from.h) / h)
    const y1 = Math.max(y0 + 1, Math.ceil(((y + 1) * from.h) / h))
    for (let x = 0; x < w; x++) {
      const x0 = Math.floor((x * from.w) / w)
      const x1 = Math.max(x0 + 1, Math.ceil(((x + 1) * from.w) / w))
      let white = 0
      for (let sy = y0; sy < y1; sy++) {
        for (let sx = x0; sx < x1; sx++) if (!(from.bytes[sy * row + (sx >> 3)] & (0x80 >> (sx & 7)))) white++
      }
      grey[y * w + x] = (white * 255) / ((y1 - y0) * (x1 - x0))
    }
  }
  return dither(grey, w, h)
}

/** The printer command, `edge` dots kept empty at the sides. */
export function logoRaster(logo: BillLogo, size: LineSize, align: LineAlign, dots: number, edge: number): number[] {
  const img = logoDots(logo, size)
  const row = Math.ceil(img.w / 8)
  const width = dots / 8
  const room = width - row
  const side = Math.min(Math.ceil(edge / 8), room)
  const left = align === 'L' ? side : align === 'R' ? room - side : Math.floor(room / 2)
  const out = new Uint8Array(width * img.h)
  for (let y = 0; y < img.h; y++) out.set(img.bytes.subarray(y * row, (y + 1) * row), y * width + left)
  return rasterCommand(width, img.h, out)
}

/** The same dots as a picture for the browser: a two-colour BMP, which needs no canvas. */
export function logoUrl(logo: BillLogo, size: LineSize): string {
  const { w, h, bytes } = logoDots(logo, size)
  const row = Math.ceil(w / 8)
  const padded = Math.ceil(row / 4) * 4
  const start = 62
  const out = new Uint8Array(start + padded * h)
  const view = new DataView(out.buffer)
  out.set([0x42, 0x4d])
  view.setUint32(2, out.length, true)
  view.setUint32(10, start, true)
  view.setUint32(14, 40, true)
  view.setInt32(18, w, true)
  view.setInt32(22, h, true)
  view.setUint16(26, 1, true)
  view.setUint16(28, 1, true)
  view.setUint32(34, padded * h, true)
  out.set([255, 255, 255, 0, 0, 0, 0, 0], 54) // 0 = white, 1 = black
  for (let y = 0; y < h; y++) out.set(bytes.subarray(y * row, (y + 1) * row), start + (h - 1 - y) * padded)
  return `data:image/bmp;base64,${base64(out)}`
}

function base64(bytes: Uint8Array): string {
  let s = ''
  for (const b of bytes) s += String.fromCharCode(b)
  return btoa(s)
}

/** Any picture as a bill logo. Throws when it cannot be read. */
export async function logoFromPicture(picture: Blob): Promise<BillLogo> {
  const url = URL.createObjectURL(picture)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    const scale = LOGO_MAX / Math.max(img.naturalWidth, img.naturalHeight)
    const w = Math.max(8, Math.round(img.naturalWidth * scale))
    const h = Math.max(1, Math.round(img.naturalHeight * scale))
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) throw new Error('no canvas')
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, w, h)
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(img, 0, 0, w, h)
    const { data } = ctx.getImageData(0, 0, w, h)
    const grey = new Float32Array(w * h)
    for (let i = 0; i < grey.length; i++) grey[i] = data[i * 4] * 0.299 + data[i * 4 + 1] * 0.587 + data[i * 4 + 2] * 0.114
    return { w, h, bits: base64(dither(grey, w, h).bytes) }
  } catch {
    throw new Error('This picture could not be opened. Try a PNG or JPG.')
  } finally {
    URL.revokeObjectURL(url)
  }
}
