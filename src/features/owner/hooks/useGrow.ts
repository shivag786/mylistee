import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { growService, type GrowStopType } from '@/features/owner/services/growService'
import { toast } from '@/utils/toast'
import { ApiError } from '@/types/api'
import { MESSAGES } from '@/constants/messages'

export const growKeys = { summary: ['owner', 'grow'] as const }

/** What is running on the Grow page, with use counts. */
export function useGrow() {
  return useQuery({ queryKey: growKeys.summary, queryFn: growService.get })
}

/** Stop one running combo / offer / coupon / spin prize. */
export function useGrowStop() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ type, id }: { type: GrowStopType; id: string }) => growService.stop(type, id),
    onSuccess: (data) => {
      qc.setQueryData(growKeys.summary, data)
      toast.success('Stopped')
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : MESSAGES.errors.generic),
  })
}
