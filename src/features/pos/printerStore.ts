import { useSyncExternalStore } from 'react'
import { onWindows } from './listeePrint'
import {
  connectedPrinterName,
  loadPrinter,
  onPrinterChange,
  reconnectBluetoothPrinter,
  savePrinter,
  type PrinterSettings,
} from './printing'

/* ------------------------------------------- one store for every screen -- */

const settingsListeners = new Set<() => void>()
let current: PrinterSettings = loadPrinter()

/** Saves the printer choices on this device and tells every open screen. */
export function setPrinterSettings(next: PrinterSettings): void {
  current = next
  savePrinter(next)
  settingsListeners.forEach((fn) => fn())
}

function subscribeSettings(fn: () => void) {
  settingsListeners.add(fn)
  return () => {
    settingsListeners.delete(fn)
  }
}

/** This device's printer choices, kept in step across screens. */
export function usePrinterSettings(): PrinterSettings {
  return useSyncExternalStore(subscribeSettings, () => current)
}

/** The Bluetooth printer's name while it is connected, else null. */
export function useConnectedPrinter(): string | null {
  return useSyncExternalStore(
    (fn) => onPrinterChange(fn),
    () => connectedPrinterName(),
  )
}

/* ------------------------- "print without this window", offered in time -- */

const OFFER_KEY = 'listee.printer.straight'
const NEVER = 'never'
/** The print window opens a moment after it is asked for, and holds the page until it closes. */
const AFTER_WINDOW_MS = 800

const offerListeners = new Set<() => void>()
let offering = false

function setOffering(next: boolean) {
  offering = next
  offerListeners.forEach((fn) => fn())
}

/** A slip just went through the print window: once a day, show how to do away with it. */
export function offerStraightPrint(): void {
  const today = new Date().toDateString()
  try {
    const last = localStorage.getItem(OFFER_KEY)
    if (!onWindows() || last === NEVER || last === today) return
    localStorage.setItem(OFFER_KEY, today)
  } catch {
    return // Private mode: it would ask at every bill.
  }
  setTimeout(() => setOffering(true), AFTER_WINDOW_MS)
}

export function closeStraightOffer(forGood = false): void {
  if (forGood) {
    try {
      localStorage.setItem(OFFER_KEY, NEVER)
    } catch {
      // It asks again tomorrow.
    }
  }
  setOffering(false)
}

export function useStraightOffer(): boolean {
  return useSyncExternalStore(
    (fn) => {
      offerListeners.add(fn)
      return () => offerListeners.delete(fn)
    },
    () => offering,
  )
}

// After a page reload: link up again with the saved printer, quietly, once.
let triedQuiet = false
export function quietReconnect() {
  if (triedQuiet) return
  triedQuiet = true
  const s = loadPrinter()
  if (s.mode === 'bluetooth' && s.btId) void reconnectBluetoothPrinter(s.btId)
}
