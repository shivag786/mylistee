import { useEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

/**
 * Makes the phone's (and browser's) Back button walk a screen that opens things
 * inside itself — a board, then a bill, then its checkout — one step at a time,
 * instead of leaving the page.
 *
 * `depth` is how many steps are open now; each one gets its own history entry.
 * Back calls `onBack` with the depth to return to. Closing a step on screen
 * takes its entry away again, so the next Back never lands on a stale one.
 * `paused` holds everything while the page is still reading its link.
 */
export function useBackSteps(depth: number, onBack: (to: number) => void, paused = false): void {
  const navigate = useNavigate()
  const location = useLocation()
  const at = (location.state as { backStep?: number } | null)?.backStep ?? 0
  /** The step our own navigation is heading to; null when none is on its way. */
  const asked = useRef<number | null>(null)
  const seen = useRef(at)

  useEffect(() => {
    if (asked.current !== null) {
      if (at !== asked.current) return
      asked.current = null
    } else if (!paused && at < seen.current && at < depth) {
      seen.current = at
      onBack(at)
      return
    }
    seen.current = at
    if (paused || at === depth) return
    if (depth > at) {
      asked.current = at + 1
      navigate({ pathname: location.pathname, search: location.search }, { state: { backStep: at + 1 } })
    } else {
      asked.current = depth
      navigate(depth - at)
    }
    // Only a change of step matters, not the callback's identity.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at, depth, paused])
}
