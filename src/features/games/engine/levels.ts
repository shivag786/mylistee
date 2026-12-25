/**
 * How each game looks and behaves on the phone: its food, its dangers and its
 * street. What it is worth (goal, safe coins, prizes) comes from the server.
 */
import type { GameKey } from '../types'

type Rgb = [number, number, number]

export interface LevelLook {
  /** Seconds for one swing at the start. */
  pace: number
  /** Landing on these layers makes the next one slippery. */
  slip: number[]
  slipName: string
  slipColor: string
  /** The layer after these is golden and counts twice. */
  gold: number[]
  /** The crow comes for the layer after these. */
  crow: number[]
  /** The held scoop melts and falls by itself. */
  melts?: boolean
  /** Seconds to finish in; a perfect layer gives one back. */
  time?: number
  /** Birthday candles are lit after a win. */
  candles?: boolean
  /** Half the width of a layer, and of its top. */
  rx: number
  top: number
  shade: boolean
  /** How much a tall tower sways. */
  sway: number
  base: string
  order: string[]
  crown: string
  faces: string[]
  crumbs: string[]
  /** Morning, afternoon and evening: top and bottom of the sky. */
  sky: [Rgb, Rgb][]
  night?: boolean
  flags?: boolean
  counter: string
  awnings: [string, string]
  dark: string
  town: string[]
}

export const LIVES = 3

export const LOOKS: Record<GameKey, LevelLook> = {
  burger: {
    pace: 2.35,
    slip: [3, 7],
    slipName: 'Makkhan! Beech mein rakhna',
    slipColor: '#ffe27a',
    gold: [5],
    crow: [],
    rx: 84,
    top: 84,
    shade: true,
    sway: 1,
    base: 'base',
    order: ['salad', 'tikki', 'cheese', 'tomato', 'paneer', 'onion', 'salad', 'tikki'],
    crown: 'crown',
    faces: ['base', 'tikki', 'paneer', 'crown'],
    crumbs: ['#f0a144', '#8fd655', '#ff7a66'],
    sky: [
      [
        [255, 181, 46],
        [255, 224, 128],
      ],
      [
        [255, 130, 60],
        [255, 200, 110],
      ],
      [
        [232, 80, 62],
        [255, 170, 96],
      ],
    ],
    counter: '#c22535',
    awnings: ['#e23744', '#2f8f3a'],
    dark: '#5a1826',
    town: ['#c43b2f', '#e8703a', '#8f2b3c', '#d9532f', '#a63244', '#ee8a3e'],
  },
  icecream: {
    pace: 2.45,
    slip: [7],
    slipName: 'Sauce! Beech mein rakhna',
    slipColor: '#4a2413',
    gold: [9],
    crow: [3, 6, 10],
    melts: true,
    rx: 62,
    top: 46,
    shade: false,
    sway: 1,
    base: 'i_base',
    order: ['i_straw', 'i_mango', 'i_choc', 'i_mint', 'i_van'],
    crown: 'i_top',
    faces: ['i_base', 'i_straw', 'i_mango', 'i_choc', 'i_mint', 'i_van'],
    crumbs: ['#ff8fab', '#ffbd3d', '#9fe3b8'],
    sky: [
      [
        [255, 150, 176],
        [255, 226, 214],
      ],
      [
        [255, 128, 150],
        [255, 208, 170],
      ],
      [
        [238, 98, 130],
        [255, 186, 140],
      ],
    ],
    counter: '#1a8f8a',
    awnings: ['#1fa6a0', '#ff6f91'],
    dark: '#8c3a5a',
    town: ['#ffd6a5', '#9adbd2', '#ffb3c6', '#fff1c9', '#8fc9e8', '#ffc49b'],
  },
  cake: {
    pace: 2.3,
    time: 28,
    slip: [3, 8, 12],
    slipName: 'Cream! Beech mein rakhna',
    slipColor: '#fff',
    gold: [6, 11],
    crow: [13],
    candles: true,
    rx: 84,
    top: 84,
    shade: true,
    sway: 1.8,
    base: 'c_base',
    order: ['c_cream', 'c_van', 'c_berry', 'c_choc', 'c_cream', 'c_pink'],
    crown: 'c_top',
    faces: ['c_base', 'c_van', 'c_choc', 'c_pink'],
    crumbs: ['#fff', '#ff9db5', '#ffc93c'],
    sky: [
      [
        [72, 184, 190],
        [214, 244, 222],
      ],
      [
        [48, 112, 160],
        [168, 186, 226],
      ],
      [
        [30, 34, 90],
        [146, 88, 164],
      ],
    ],
    night: true,
    flags: true,
    counter: '#c93a66',
    awnings: ['#e0527c', '#ffc93c'],
    dark: '#4a1a38',
    town: ['#e0527c', '#f2a65a', '#7a2f55', '#ee7f6d', '#a63a62'],
  },
}
