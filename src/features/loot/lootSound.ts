import { buzz, soundOn } from '@/features/spinner/spinFeedback'
import { note } from '@/utils/beep'
import type { LineKey } from './engine/lootGame'

/**
 * The sounds of Listee Loot. A line is spoken by its recording in
 * assets/loot/voices/<line>.mp3; one not recorded yet gets a short chirp in the
 * pitch of who says it. The spin's Sound and Vibration switches rule here too.
 */
const recordings = import.meta.glob<string>('@/assets/loot/voices/*.mp3', { eager: true, query: '?url', import: 'default' })
const voices = new Map(Object.entries(recordings).map(([path, url]) => [path.split('/').at(-1)!.replace('.mp3', ''), url]))
const PITCH: Record<string, number> = { samosa: 620, pair: 560, chai: 470, burger: 300, car: 240 }

const play = (...tune: [freq: number, delay: number, length: number, volume: number, slideTo?: number][]) => {
  if (soundOn()) tune.forEach((n) => note(...n))
}

let speaking: HTMLAudioElement | null = null

export const lootSound = {
  say(line: LineKey) {
    if (!soundOn()) return
    const url = voices.get(line)
    if (url) {
      speaking?.pause()
      speaking = new Audio(url)
      speaking.play().catch(() => undefined)
      return
    }
    const f = PITCH[line.split('-')[0]] ?? 500
    play([f, 0, 0.09, 0.1, f * 1.3], [f * 1.2, 0.11, 0.09, 0.1, f * 0.9], [f * 1.05, 0.22, 0.13, 0.1, f * 1.5])
  },
  hush() {
    speaking?.pause()
    speaking = null
  },
  step: (light: boolean) => play([light ? 120 : 150, 0, 0.06, 0.07, 55]),
  throw: () => play([420, 0, 0.2, 0.08, 900]),
  hit() {
    play([900, 0, 0.35, 0.2, 380], [150, 0, 0.14, 0.4, 50])
    buzz(40)
  },
  /** A plate against crates, pots or a cart. */
  thud: () => play([190, 0, 0.16, 0.3, 80]),
  miss: () => play([260, 0, 0.3, 0.14, 110]),
  tick: () => play([1250, 0, 0.05, 0.14]),
  knock(n: number) {
    play([140 + n * 60, 0, 0.18, 0.4, 70])
    buzz(30 * n)
  },
  open: () => play([523, 0, 0.26, 0.18], [659, 0.1, 0.26, 0.18], [784, 0.2, 0.26, 0.18], [1047, 0.3, 0.36, 0.18]),
  over: () => play([300, 0, 0.4, 0.24, 90]),
}
