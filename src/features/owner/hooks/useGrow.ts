import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { growService, type BetterLuck, type GrowStopType } from '@/features/owner/services/growService'
import type { AnyGame } from '@/features/games/types'
import { ownerKeys } from '@/features/owner/hooks/useOwner'
import { toast } from '@/utils/toast'
import { ApiError } from '@/types/api'
import { MESSAGES } from '@/constants/messages'

export const growKeys = {
  summary: ['owner', 'grow'] as const,
  /** The game pages: a prize added or stopped can turn the wheel on or off there. */
  games: ['owner', 'games'] as const,
}

/** What is running on the Grow page, with use counts. */
export function useGrow() {
  return useQuery({ queryKey: growKeys.summary, queryFn: growService.get })
}

/** Run the last day's spin prizes again, every day. */
export function useSpinAgain() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: growService.spinAgain,
    onSuccess: (data) => {
      qc.setQueryData(growKeys.summary, data)
      void qc.invalidateQueries({ queryKey: ownerKeys.offers })
      void qc.invalidateQueries({ queryKey: growKeys.games })
      toast.success('Your prizes are back on the wheel')
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.reason : MESSAGES.errors.generic),
  })
}

/** Everything that shows a game or the wheel: the Grow page, the game pages, the dashboard. */
function useRefreshGames() {
  const qc = useQueryClient()
  return () => {
    void qc.invalidateQueries({ queryKey: ownerKeys.dashboard })
    void qc.invalidateQueries({ queryKey: ownerKeys.offers })
    return Promise.all([
      qc.invalidateQueries({ queryKey: growKeys.summary }),
      qc.invalidateQueries({ queryKey: growKeys.games }),
    ])
  }
}

/** What was started with an end date runs every day from now on. */
export function useKeepOn() {
  const refresh = useRefreshGames()
  return useMutation({
    mutationFn: (game: AnyGame) => growService.keepOn(game),
    onSuccess: () => {
      toast.success('It runs every day now')
      return refresh()
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.reason : MESSAGES.errors.generic),
  })
}

/** The day of the week on which the wheel and the games rest. */
export function useOffDay() {
  const refresh = useRefreshGames()
  return useMutation({
    mutationFn: (day: number | null) => growService.setOffDay(day),
    onSuccess: refresh,
    onError: (err) => toast.error(err instanceof ApiError ? err.reason : MESSAGES.errors.generic),
  })
}

/** "Better luck next time" on the wheel: off, or how often. */
export function useBetterLuck() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (level: BetterLuck) => growService.setBetterLuck(level),
    onSuccess: (data) => qc.setQueryData(growKeys.summary, data),
    onError: (err) => toast.error(err instanceof ApiError ? err.reason : MESSAGES.errors.generic),
  })
}

/** Stop one running combo / offer / coupon / spin prize. */
export function useGrowStop() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ type, id }: { type: GrowStopType; id: string }) => growService.stop(type, id),
    onSuccess: (data) => {
      qc.setQueryData(growKeys.summary, data)
      void qc.invalidateQueries({ queryKey: growKeys.games })
      toast.success('Stopped')
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : MESSAGES.errors.generic),
  })
}
