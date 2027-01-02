/** The words on the screen; the voices are Hindi in both. */
export type LootLanguage = 'hi' | 'en'

/** How a play ended. */
export interface LootResult {
  won: boolean
  /** Runners knocked down. */
  caught: number
  /** Seconds used. */
  seconds: number
}
