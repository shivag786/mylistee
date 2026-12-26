import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { growService, type BetterLuck, type GrowStopType } from '@/features/owner/services/growService'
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

/** Run the last day's spin prizes again, today. */
export function useSpinAgain() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: growService.spinAgain,
    onSuccess: (data) => {
      qc.setQueryData(growKeys.summary, data)
      void qc.invalidateQueries({ queryKey: ownerKeys.offers })
      void qc.invalidateQueries({ queryKey: growKeys.games })
      toast.success('Your prizes are back on the wheel for today')
    },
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
