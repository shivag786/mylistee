/** Which way the phone's back points, so that turning it looks around in the game. */

interface AsksFirst {
  requestPermission?: () => Promise<PermissionState>
}

/** iPhones ask the customer first, and only right after a tap: call it before any other waiting. */
export async function mayFeelTurns(): Promise<boolean> {
  if (!('DeviceOrientationEvent' in window)) return false
  const ask = (DeviceOrientationEvent as unknown as AsksFirst).requestPermission
  if (!ask) return true
  return ask.call(DeviceOrientationEvent).then(
    (said) => said === 'granted',
    () => false,
  )
}

/** The compass angle of the phone's back in radians, clockwise; null while it lies flat. */
export function headingOf(alpha: number, beta: number, gamma: number): number | null {
  const [a, b, c] = [alpha, beta, gamma].map((d) => (d * Math.PI) / 180)
  const east = -(Math.cos(a) * Math.sin(c) + Math.sin(a) * Math.sin(b) * Math.cos(c))
  const north = -(Math.sin(a) * Math.sin(c) - Math.cos(a) * Math.sin(b) * Math.cos(c))
  return Math.hypot(east, north) < 0.3 ? null : Math.atan2(east, north)
}

/** Tells every turn of the phone; a computer never does. Gives back how to stop. */
export function watchHeading(onTurn: (heading: number) => void): () => void {
  const felt = (e: DeviceOrientationEvent) => {
    if (e.alpha === null || e.beta === null || e.gamma === null) return
    const heading = headingOf(e.alpha, e.beta, e.gamma)
    if (heading !== null) onTurn(heading)
  }
  window.addEventListener('deviceorientation', felt)
  return () => window.removeEventListener('deviceorientation', felt)
}
