/**
 * Listee Print: the small Windows program (tools/listee-print) that takes a
 * slip from this page and prints it on a USB or any other Windows printer,
 * with no print window. It listens on this computer only.
 */

/** Same port as Server.Port in tools/listee-print/ListeePrint.cs. */
const LISTEE_PRINT_URL = 'http://127.0.0.1:18632'

export const LISTEE_PRINT_DOWNLOAD = '/downloads/ListeePrint.exe'

export interface WindowsPrinter {
  name: string
  isDefault: boolean
  /** Why it cannot print now, or null. */
  problem: string | null
  /** The paper width chosen for it in Windows. */
  paperMm: number | null
}

export interface ListeePrintStatus {
  app: 'listee-print'
  version: string
  printers: WindowsPrinter[]
}

/** The program runs on Windows computers only. */
export function onWindows(): boolean {
  return typeof navigator !== 'undefined' && /Windows NT/.test(navigator.userAgent)
}

/** The browser was told not to let Listee reach this computer's programs. */
export async function reachBlocked(): Promise<boolean> {
  for (const name of ['loopback-network', 'local-network-access']) {
    try {
      return (await navigator.permissions.query({ name: name as PermissionName })).state === 'denied'
    } catch {
      // This browser calls it something else, or does not ask at all.
    }
  }
  return false
}

/** The program and its printers. Throws when it is not running here. */
export async function listeePrintStatus(signal?: AbortSignal): Promise<ListeePrintStatus> {
  const res = await fetch(`${LISTEE_PRINT_URL}/status`, { signal })
  if (!res.ok) throw new Error('Listee Print did not answer.')
  return (await res.json()) as ListeePrintStatus
}

/** Prints the bytes on that printer. Throws with a message to show. */
export async function listeePrint(bytes: Uint8Array, printer: string): Promise<void> {
  let res: Response
  try {
    res = await fetch(`${LISTEE_PRINT_URL}/print?printer=${encodeURIComponent(printer)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/octet-stream' },
      body: new Blob([bytes as BlobPart]),
    })
  } catch {
    throw new Error(
      (await reachBlocked())
        ? 'Chrome is blocking the printer. Allow it for listee.org from the icon left of the address, then print again.'
        : 'Listee Print is not running on this computer. Open “Listee Print” from the Start menu, then print again.',
    )
  }
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: string } | null
    throw new Error(body?.error ?? 'Could not print.')
  }
}
