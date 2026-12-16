import { useState } from 'react'
import { AlertTriangle, Check, CheckCheck, Clock } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { ErrorState } from '@/components/feedback/ErrorState'
import { SkeletonList } from '@/components/feedback/skeletons'
import { cn } from '@/utils/cn'
import { rupees, useWhatsAppMessages, type WaMessage } from '../whatsappWallet'

const FILTERS = [
  { key: '', label: 'All' },
  { key: 'sent', label: 'Sent' },
  { key: 'failed', label: 'Not sent' },
] as const

const STATUS: Record<WaMessage['status'], { label: string; icon: typeof Check; className: string }> = {
  queued: { label: 'Sending', icon: Clock, className: 'bg-surface-muted text-text-muted' },
  sent: { label: 'Sent', icon: Check, className: 'bg-surface-muted text-text-secondary' },
  delivered: { label: 'Delivered', icon: CheckCheck, className: 'bg-surface-muted text-text-secondary' },
  read: { label: 'Read', icon: CheckCheck, className: 'bg-[#34B7F1]/10 text-[#1A8FC4]' },
  failed: { label: 'Not sent', icon: AlertTriangle, className: 'bg-destructive-soft text-destructive' },
}

/** Every WhatsApp message the shop paid for: to whom, what, how far it got and what it cost. */
export function WhatsAppMessagesPanel() {
  const [filter, setFilter] = useState<'' | 'sent' | 'failed'>('')
  const [page, setPage] = useState(1)
  const { data, isLoading, isError, refetch, isFetching } = useWhatsAppMessages(filter, page)

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => {
              setFilter(f.key)
              setPage(1)
            }}
            aria-pressed={filter === f.key}
            className={cn(
              'rounded-full border px-3 py-1.5 text-small font-semibold',
              filter === f.key ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-surface text-text-secondary',
            )}
          >
            {f.label}
          </button>
        ))}
        <span className="ml-auto text-small text-text-muted">✓ sent · ✓✓ delivered · blue ✓✓ read</span>
      </div>

      {isLoading ? (
        <SkeletonList rows={5} />
      ) : isError || !data ? (
        <ErrorState onRetry={() => refetch()} />
      ) : data.items.length === 0 ? (
        <Card padding="md" className="text-center text-caption text-text-secondary">
          No WhatsApp messages yet. Bills you send on WhatsApp show up here with whether they were delivered and read.
        </Card>
      ) : (
        <Card padding="none" className={cn(isFetching && 'opacity-70')}>
          <ul className="divide-y divide-border">
            {data.items.map((m) => {
              const s = STATUS[m.status] ?? STATUS.sent
              const Icon = s.icon
              return (
                <li key={m.id} className="flex items-start gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-caption font-semibold text-foreground">
                      {m.name ? `${m.name} · ` : ''}
                      <span className="font-mono">{m.phone}</span>
                    </p>
                    <p className="text-small text-text-muted">
                      {m.label}
                      {m.orderToken && ` · #${m.orderToken}`}
                      {m.at && ` · ${new Date(m.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}`}
                    </p>
                    {m.error && <p className="mt-0.5 text-small text-destructive">{m.error}</p>}
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-small font-semibold', s.className)}>
                      <Icon className="size-3.5" aria-hidden /> {s.label}
                    </span>
                    <span className="text-[11px] text-text-muted">{m.charge > 0 ? rupees(m.charge) : (m.credits ?? 0) > 0 ? '1 credit' : m.status === 'failed' ? 'no charge' : ''}</span>
                  </div>
                </li>
              )
            })}
          </ul>
        </Card>
      )}

      {data && data.meta.lastPage > 1 && (
        <div className="flex items-center justify-center gap-2">
          <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
            Newer
          </Button>
          <span className="text-small text-text-muted">
            Page {data.meta.currentPage} of {data.meta.lastPage}
          </span>
          <Button size="sm" variant="outline" disabled={page >= data.meta.lastPage} onClick={() => setPage((p) => p + 1)}>
            Older
          </Button>
        </div>
      )}
    </div>
  )
}
