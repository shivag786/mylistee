import { useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { BellRing, CheckCheck, ChevronLeft, ChevronRight } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/feedback/Spinner'
import { ErrorState } from '@/components/feedback/ErrorState'
import { EmptyState } from '@/components/feedback/EmptyState'
import { usePageTitle } from '@/hooks/usePageTitle'
import { apiClient } from '@/services/apiClient'
import { cn } from '@/utils/cn'
import { timeIST } from '@/features/owner/orderStage'

interface Alert {
  id: string
  type: string
  severity: 'low' | 'medium' | 'high' | 'critical' | string
  title: string
  body: string | null
  by: string | null
  read: boolean
  at: string | null
}

interface AlertsPayload {
  alerts: Alert[]
  unread: number
  page: number
  lastPage: number
}

const dateIST = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' }) : ''

/**
 * Everything the shop warned the owner about: big discounts, cancelled bills,
 * cash short at day close, orders kept waiting, low stock.
 */
export function AlertsPage() {
  usePageTitle('Alerts')
  const qc = useQueryClient()
  const [params, setParams] = useSearchParams()
  const page = Math.max(1, Number(params.get('page')) || 1)
  const alerts = useQuery({
    queryKey: ['owner', 'alerts', page],
    queryFn: () => apiClient.get<AlertsPayload>('business/alerts', { query: { page } }),
    placeholderData: keepPreviousData,
  })
  const markRead = useMutation({
    mutationFn: () => apiClient.post<null>('business/alerts/read'),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['owner', 'alerts'] })
      void qc.invalidateQueries({ queryKey: ['owner', 'today'] })
    },
  })
  const unread = alerts.data?.unread ?? 0
  // Opening the page is reading them; the dots stay on this visit.
  useEffect(() => {
    if (unread > 0 && !markRead.isPending && !markRead.isSuccess) markRead.mutate()
  }, [unread, markRead])

  const go = (p: number) => setParams(p > 1 ? { page: String(p) } : {}, { replace: true })

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-title font-bold text-foreground">Alerts</h1>
          <p className="text-caption text-text-secondary">Discounts, cancelled bills, cash short at close, orders kept waiting.</p>
        </div>
        {unread > 0 && (
          <Button variant="outline" size="sm" leftIcon={<CheckCheck className="size-4" />} onClick={() => markRead.mutate()}>
            Mark all read
          </Button>
        )}
      </header>

      {alerts.isLoading ? (
        <div className="flex min-h-[40dvh] items-center justify-center">
          <Spinner size={32} label="Loading alerts" />
        </div>
      ) : alerts.isError || !alerts.data ? (
        <ErrorState onRetry={() => void alerts.refetch()} />
      ) : alerts.data.alerts.length === 0 ? (
        <EmptyState icon={<BellRing className="size-7" />} title="No alerts" description="When something needs your eye, it shows up here." />
      ) : (
        <Card padding="none" className={cn('overflow-hidden', alerts.isPlaceholderData && 'opacity-60')}>
          <ul className="divide-y divide-border/60">
            {alerts.data.alerts.map((a) => (
              <li key={a.id} className={cn('flex items-start gap-3 px-4 py-3', !a.read && 'bg-rose-50/60')}>
                <span
                  className={cn('mt-1.5 size-2.5 shrink-0 rounded-full', a.severity === 'critical' || a.severity === 'high' ? 'bg-rose-500' : 'bg-amber-400')}
                  aria-hidden
                />
                <span className="min-w-0 flex-1">
                  <span className={cn('block text-caption text-foreground', !a.read ? 'font-bold' : 'font-semibold')}>{a.title}</span>
                  {a.body && <span className="block text-small text-text-secondary">{a.body}</span>}
                  {a.by && <span className="block text-small text-text-muted">by {a.by}</span>}
                </span>
                <span className="shrink-0 text-right text-small text-text-muted">
                  {timeIST(a.at)}
                  <br />
                  {dateIST(a.at)}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {alerts.data && alerts.data.lastPage > 1 && (
        <nav className="flex items-center justify-center gap-3" aria-label="Pages">
          <Button variant="outline" size="sm" leftIcon={<ChevronLeft className="size-4" />} disabled={page <= 1} onClick={() => go(page - 1)}>
            Newer
          </Button>
          <span className="text-caption text-text-secondary">
            Page {alerts.data.page} of {alerts.data.lastPage}
          </span>
          <Button variant="outline" size="sm" rightIcon={<ChevronRight className="size-4" />} disabled={page >= alerts.data.lastPage} onClick={() => go(page + 1)}>
            Older
          </Button>
        </nav>
      )}
    </div>
  )
}
