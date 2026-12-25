import { note } from '@/utils/beep'
import { buzz, soundOn } from '@/features/spinner/spinFeedback'

/** The sounds of the tower, made in the browser. The spin's Sound and Vibration switches rule here too. */
const play = (
  ...tune: [freq: number, delay: number, length: number, volume: number, slideTo?: number][]
) => {
  if (soundOn()) tune.forEach((n) => note(...n))
}
const SCALE = [523, 587, 659, 784, 880, 1047, 1175, 1319]

export const gameSound = {
  tap: () => play([500, 0, 0.06, 0.12, 700]),
  drop: () => play([620, 0, 0.16, 0.07, 260]),
  tick: () => play([1250, 0, 0.05, 0.16]),
  land() {
    play([150, 0, 0.12, 0.4, 60])
    buzz(12)
  },
  perfect(streak: number) {
    const f = SCALE[Math.min(streak - 1, SCALE.length - 1)]
    play([150, 0, 0.1, 0.3, 60], [f, 0.02, 0.2, 0.2], [f * 1.5, 0.09, 0.24, 0.13])
    buzz([10, 30, 18])
  },
  miss() {
    play([300, 0, 0.4, 0.3, 70])
    buzz(90)
  },
  goal: () => play([659, 0, 0.2, 0.17], [784, 0.08, 0.2, 0.17], [1047, 0.16, 0.2, 0.17]),
  win() {
    play(
      ...[523, 659, 784, 1047, 784, 1047].map(
        (f, i) => [f, i * 0.1, 0.26, 0.18] as [number, number, number, number],
      ),
    )
    buzz([40, 60, 40, 60, 120])
  },
  /** Coins are safe. */
  bell() {
    for (let k = 0; k < 3; k++) play([1319, k * 0.2, 0.45, 0.2], [1976, k * 0.2 + 0.03, 0.45, 0.2])
    play(
      ...[1047, 1319, 1568, 2093].map(
        (f, i) => [f, 0.62 + i * 0.09, 0.3, 0.17] as [number, number, number, number],
      ),
    )
    buzz([60, 40, 60, 40, 140])
  },
  caw: () => play([760, 0, 0.19, 0.2, 420], [760, 0.24, 0.19, 0.2, 420]),
  crash() {
    for (let i = 0; i < 9; i++) play([200 - i * 12, i * 0.07, 0.16, 0.24, 45])
    buzz([80, 40, 120])
  },
}
