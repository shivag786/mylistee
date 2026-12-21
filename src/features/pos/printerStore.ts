import { useSyncExternalStore } from 'react'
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

// After a page reload: link up again with the saved printer, quietly, once.
let triedQuiet = false
export function quietReconnect() {
  if (triedQuiet) return
  triedQuiet = true
  const s = loadPrinter()
  if (s.mode === 'bluetooth' && s.btId) void reconnectBluetoothPrinter(s.btId)
}
