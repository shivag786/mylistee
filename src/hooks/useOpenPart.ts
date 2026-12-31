import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'

/** How long a page may take to load its settings before giving up. */
const WAIT_MS = 6000
const GLOW_MS = 2200

/**
 * A link to one part of a page (/business/gst#upi) scrolls there once that part
 * is on the page, and lights it up for a moment so the eye lands on it.
 */
export function useOpenPart() {
  const { pathname, hash, key } = useLocation()
  useEffect(() => {
    const id = decodeURIComponent(hash.slice(1))
    if (!/^[a-z][a-z-]*$/.test(id)) return
    const started = Date.now()
    let glow: HTMLElement | null = null
    let timer = window.setInterval(() => {
      const part = document.getElementById(id)
      if (part) {
        window.clearInterval(timer)
        const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
        part.scrollIntoView({ behavior: still ? 'instant' : 'smooth', block: 'center' })
        glow = part
        part.classList.add('part-glow')
        timer = window.setTimeout(() => part.classList.remove('part-glow'), GLOW_MS)
      } else if (Date.now() - started > WAIT_MS) window.clearInterval(timer)
    }, 100)
    return () => {
      window.clearInterval(timer)
      window.clearTimeout(timer)
      glow?.classList.remove('part-glow')
    }
  }, [pathname, hash, key])
}
