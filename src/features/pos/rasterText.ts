/**
 * Text drawn as dots, for what a receipt printer's own letters cannot write
 * (Hindi and other scripts). Uses this device's fonts.
 */

/** GS v 0: a black-and-white picture, `widthBytes` × 8 dots wide. */
export function rasterCommand(widthBytes: number, height: number, bits: ArrayLike<number>): number[] {
  return [0x1b, 0x61, 0, 0x1d, 0x76, 0x30, 0x00, widthBytes & 0xff, widthBytes >> 8, height & 0xff, height >> 8, ...Array.from(bits)]
}

/** Letters outside plain English? (Signs and emoji alone are not worth a picture.) */
export function needsDrawing(text: string): boolean {
  return /[^\x20-\x7e]/.test(text) && /[\p{L}\p{M}]/u.test(text.replace(/[\x20-\x7e]/g, ''))
}

/** Breaks at spaces to fit; a single word that is too long is cut. */
export function wrapWords(text: string, fits: (s: string) => boolean): string[] {
  const lines: string[] = []
  let line = /^ */.exec(text)?.[0] ?? ''
  let empty = true
  for (const word of text.trim().split(/ +/)) {
    if (fits(empty ? line + word : `${line} ${word}`)) {
      line = empty ? line + word : `${line} ${word}`
      empty = false
      continue
    }
    if (!empty) {
      lines.push(line)
      line = ''
    }
    for (const ch of word) {
      if (line && !fits(line + ch)) {
        lines.push(line)
        line = ''
      }
      line += ch
    }
    empty = false
  }
  lines.push(line)
  return lines
}

export interface DrawOptions {
  /** Dots across the paper. */
  dots: number
  /** Dots left empty at each side. */
  edge?: number
  bold?: boolean
  center?: boolean
  /** Against the right edge. */
  end?: boolean
  /** Larger, for what must stand out. */
  large?: boolean
  /** Larger still. */
  huge?: boolean
  /** Put at the right end of the last line. */
  right?: string
}

/** The printer command for this text, or null where nothing can be drawn. */
export function drawText(text: string, { dots, edge = 0, bold, center, end, large, huge, right }: DrawOptions): number[] | null {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return null
  const size = huge ? 48 : large ? 34 : 25
  const font = `${bold ? 700 : 500} ${size}px "Nirmala UI", "Noto Sans Devanagari", Mangal, system-ui, sans-serif`
  ctx.font = font
  const rightWidth = right ? ctx.measureText(right).width + 12 : 0
  const lines = wrapWords(text, (s) => ctx.measureText(s).width <= dots - 2 * edge - rightWidth)
  const lineHeight = Math.ceil(size * 1.4)
  canvas.width = dots
  canvas.height = lineHeight * lines.length
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.fillStyle = '#000'
  // Sizing the canvas cleared its settings.
  ctx.font = font
  ctx.textBaseline = 'middle'
  lines.forEach((line, i) => {
    const y = lineHeight * (i + 0.5)
    const width = ctx.measureText(line).width
    ctx.fillText(line, center ? (dots - width) / 2 : end ? dots - edge - width : edge, y)
    if (right && i === lines.length - 1) ctx.fillText(right, dots - edge - rightWidth + 12, y)
  })
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height)
  const widthBytes = dots / 8
  const bits = new Uint8Array(widthBytes * canvas.height)
  for (let y = 0; y < canvas.height; y++) {
    for (let x = 0; x < dots; x++) {
      if (data[(y * dots + x) * 4] < 150) bits[y * widthBytes + (x >> 3)] |= 0x80 >> (x & 7)
    }
  }
  return rasterCommand(widthBytes, canvas.height, bits)
}
