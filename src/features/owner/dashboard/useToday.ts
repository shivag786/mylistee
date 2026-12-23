import { useQuery } from '@tanstack/react-query'
import { apiClient } from '@/services/apiClient'
import type { TodayData } from './todayTypes'

/** The shop's business day; the summary and the full board share one request. */
export function useToday() {
  return useQuery({
    queryKey: ['owner', 'today'],
    queryFn: () => apiClient.get<TodayData>('business/dashboard/today'),
    refetchInterval: 60_000,
  })
}
