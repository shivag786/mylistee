import { QueryClient } from '@tanstack/react-query'
import { ApiError } from '@/types/api'

/**
 * Shared TanStack Query client.
 *
 * Configured to never serve stale data: repeated reports of out-of-date screens
 * made freshness worth more than the saved requests. Every query refetches on
 * mount, on reconnect and on window focus.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Nothing is served stale. Every mount/remount refetches, so the screen
      // always reflects the server rather than a snapshot from minutes ago.
      staleTime: 0,
      // Kept briefly so a back-navigation paints instantly instead of flashing
      // a skeleton — the data is still refetched immediately underneath.
      gcTime: 30_000,
      refetchOnMount: 'always',
      refetchOnReconnect: 'always',
      retry: (failureCount, error) => {
        // The server briefly unreachable (its database restarting, a dropped
        // connection): keep trying for about a minute. While a query retries
        // it keeps showing what it already had, so the screen doesn't flip to
        // "Something went wrong" over a hiccup the server recovers from.
        if (error instanceof ApiError && error.isTransient) return failureCount < 8
        // Auth/validation errors won't change on a retry.
        if (error instanceof ApiError && error.status >= 400 && error.status < 500) {
          return false
        }
        return failureCount < 1
      },
      // 1s, 2s, 4s, 8s, then every 10s.
      retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 10_000),
      refetchOnWindowFocus: true,
    },
    mutations: {
      retry: false,
    },
  },
})
