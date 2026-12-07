import { useCallback, useSyncExternalStore } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { AnimatePresence, motion } from 'framer-motion'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { ApiError } from '@/types/api'

/**
 * Slim banner while the server isn't answering and the app keeps retrying for
 * the person (the live database restarts now and then). It turns a hiccup into
 * "hold on, nothing is lost" instead of a broken page, and goes away by itself
 * once requests go through again.
 */
export function ReconnectingBanner() {
  const { reconnecting } = useAuth()
  const queryClient = useQueryClient()

  const subscribe = useCallback(
    (onChange: () => void) => queryClient.getQueryCache().subscribe(onChange),
    [queryClient],
  )
  // Two failures in a row (the second a second after the first) so a single
  // slow request doesn't flash the banner.
  const retrying = useSyncExternalStore(subscribe, () =>
    queryClient
      .getQueryCache()
      .getAll()
      .some(
        (query) =>
          query.state.fetchStatus === 'fetching' &&
          query.state.fetchFailureCount >= 2 &&
          query.state.fetchFailureReason instanceof ApiError &&
          query.state.fetchFailureReason.isTransient,
      ),
  )

  return (
    <AnimatePresence>
      {(reconnecting || retrying) && (
        <motion.div
          initial={{ y: -40, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -40, opacity: 0 }}
          transition={{ duration: 0.25 }}
          role="status"
          aria-live="polite"
          className="fixed inset-x-0 top-0 z-[60] flex items-center justify-center gap-2 bg-warning px-4 py-2 text-caption font-medium text-warning-foreground shadow-soft"
        >
          <Loader2 className="size-4 animate-spin" aria-hidden />
          Reconnecting to Listee… you stay signed in and nothing is lost.
        </motion.div>
      )}
    </AnimatePresence>
  )
}
