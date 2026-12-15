/**
 * WhatsApp offers report: what went out, to whom, and how far it got
 * (sent, delivered, read, failed) with the cost. Filter by days and message;
 * open a send to see each customer.
 */
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { CheckCheck, Eye, IndianRupee, Send, XCircle } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { ErrorState } from '@/components/feedback/ErrorState'
import { SkeletonList } from '@/components/feedback/skeletons'
import { Spinner } from '@/components/feedback/Spinner'
import { apiClient } from '@/services/apiClient'
import { cn } from '@/utils/cn'

interface Tally {
  sent: number
  delivered: number
  read: number
  failed: number
  cost: number
}

interface Report {
  from: string
  to: string
  totals: Tally & { campaigns: number; recipients: number }
  templates: { id: string; name: string }[]
  campaigns: (Tally & {
    id: string
    template: string | null
    audience: string
    values: string[]
    recipients: number
    waiting: number
    finished: boolean
    createdAt: string | null
  })[]
  meta: { page: number; lastPage: number; total: number }
}

interface Detail {
  id: string
  template: string | null
  audience: string
  values: string[]
  createdAt: string | null
  messages: { phone: string; name: string | null; status: string; error: string | null; cost: number; at: string | null }[]
}

const RANGES = [
  { key: '7', label: 'Last 7 days' },
  { key: '30', label: 'Last 30 days' },
  { key: '90', label: 'Last 90 days' },
  { key: 'custom', label: 'Pick dates' },
] as const

const STATUS: Record<string, { label: string; tone: string }> = {
  queued: { label: 'Waiting', tone: 'bg-surface-muted text-text-secondary' },
  sent: { label: 'Sent', tone: 'bg-sky-100 text-sky-800' },
  delivered: { label: 'Delivered', tone: 'bg-emerald-100 text-emerald-800' },
  read: { label: 'Read', tone: 'bg-emerald-600 text-white' },
  failed: { label: 'Failed', tone: 'bg-rose-100 text-rose-700' },
}

const ymd = (d: Date) => d.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
const daysAgo = (n: number) => ymd(new Date(Date.now() - n * 86_400_000))
const money = (n: number) => `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`
const when = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : ''
const select = 'h-10 w-full rounded-lg border border-border bg-surface px-2 text-caption font-semibold text-foreground'

export function WhatsAppReportPanel() {
  const [range, setRange] = useState<(typeof RANGES)[number]['key']>('30')
  const [from, setFrom] = useState(daysAgo(29))
  const [to, setTo] = useState(ymd(new Date()))
  const [template, setTemplate] = useState('')
  const [page, setPage] = useState(1)
  const [open, setOpen] = useState<string | null>(null)

  const dates = range === 'custom' ? { from, to } : { from: daysAgo(Number(range) - 1), to: ymd(new Date()) }
  const report = useQuery({
    queryKey: ['owner', 'whatsapp-report', dates.from, dates.to, template, page],
    queryFn: () =>
      apiClient.get<Report>('business/whatsapp/report', {
        query: { from: dates.from, to: dates.to, page, ...(template ? { template } : {}) },
      }),
    placeholderData: (prev) => prev,
  })

  const r = report.data
  const t = r?.totals

  return (
    <div className="space-y-4">
      {/* Filters: stacked drop-downs on phones, one row on laptops. */}
      <Card padding="md" className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <label className="space-y-1">
          <span className="text-small font-semibold text-text-secondary">Days</span>
          <select
            className={select}
            value={range}
            onChange={(e) => {
              setRange(e.target.value as typeof range)
              setPage(1)
            }}
          >
            {RANGES.map((x) => (
              <option key={x.key} value={x.key}>
                {x.label}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1">
          <span className="text-small font-semibold text-text-secondary">Message</span>
          <select
            className={select}
            value={template}
            onChange={(e) => {
              setTemplate(e.target.value)
              setPage(1)
            }}
          >
            <option value="">All messages</option>
            {(r?.templates ?? []).map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
        </label>
        {range === 'custom' && (
          <>
            <label className="space-y-1">
              <span className="text-small font-semibold text-text-secondary">From</span>
              <input type="date" className={select} value={from} max={to} onChange={(e) => (setFrom(e.target.value), setPage(1))} />
            </label>
            <label className="space-y-1">
              <span className="text-small font-semibold text-text-secondary">To</span>
              <input type="date" className={select} value={to} min={from} max={ymd(new Date())} onChange={(e) => (setTo(e.target.value), setPage(1))} />
            </label>
          </>
        )}
      </Card>

      {report.isLoading ? (
        <SkeletonList rows={4} />
      ) : report.isError || !r || !t ? (
        <ErrorState onRetry={() => void report.refetch()} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            <Stat icon={Send} label="Sends" value={String(t.campaigns)} />
            <Stat icon={Send} label="Messages sent" value={String(t.sent)} />
            <Stat icon={CheckCheck} label="Delivered" value={String(t.delivered)} />
            <Stat icon={Eye} label="Read" value={String(t.read)} />
            <Stat icon={XCircle} label="Failed" value={String(t.failed)} tone={t.failed > 0 ? 'text-rose-700' : undefined} />
            <Stat icon={IndianRupee} label="Cost" value={money(t.cost)} />
          </div>

          {r.campaigns.length === 0 ? (
            <Card padding="lg" className="text-center text-caption text-text-secondary">
              No offers sent in these days.
            </Card>
          ) : (
            <ul className="space-y-2">
              {r.campaigns.map((c) => (
                <li key={c.id}>
                  <button type="button" onClick={() => setOpen(c.id)} className="w-full text-left">
                    <Card padding="md" className="min-w-0 space-y-2 transition-colors hover:border-primary">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-body font-bold text-foreground">{c.template ?? 'Offer'}</p>
                          <p className="text-small text-text-muted">
                            {when(c.createdAt)} · {c.audience} · {c.recipients} {c.recipients === 1 ? 'customer' : 'customers'}
                          </p>
                        </div>
                        <span className="shrink-0 text-caption font-bold text-foreground">{money(c.cost)}</span>
                      </div>
                      {c.values.length > 0 && <p className="line-clamp-2 text-caption text-text-secondary">“{c.values.join(' · ')}”</p>}
                      <div className="flex flex-wrap gap-1.5 text-[11px] font-semibold">
                        <Pill tone={STATUS.sent.tone}>{c.sent} sent</Pill>
                        <Pill tone={STATUS.delivered.tone}>{c.delivered} delivered</Pill>
                        <Pill tone={STATUS.read.tone}>{c.read} read</Pill>
                        {c.failed > 0 && <Pill tone={STATUS.failed.tone}>{c.failed} failed</Pill>}
                        {!c.finished && <Pill tone={STATUS.queued.tone}>sending…</Pill>}
                      </div>
                    </Card>
                  </button>
                </li>
              ))}
            </ul>
          )}

          {r.meta.lastPage > 1 && (
            <div className="flex items-center justify-between">
              <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                Previous
              </Button>
              <span className="text-caption text-text-muted">
                Page {r.meta.page} of {r.meta.lastPage}
              </span>
              <Button size="sm" variant="outline" disabled={page >= r.meta.lastPage} onClick={() => setPage(page + 1)}>
                Next
              </Button>
            </div>
          )}
        </>
      )}

      {open && <SendDetail id={open} onClose={() => setOpen(null)} />}
    </div>
  )
}

function SendDetail({ id, onClose }: { id: string; onClose: () => void }) {
  const [status, setStatus] = useState('')
  const detail = useQuery({
    queryKey: ['owner', 'whatsapp-report', 'send', id, status],
    queryFn: () => apiClient.get<Detail>(`business/whatsapp/report/${id}`, status ? { query: { status } } : undefined),
    placeholderData: (prev) => prev,
  })
  const d = detail.data

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex max-h-[92dvh] w-[calc(100vw-1.5rem)] max-w-lg flex-col gap-3 p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle>{d?.template ?? 'Offer'}</DialogTitle>
          <DialogDescription>
            {d ? `${when(d.createdAt)} · ${d.audience}` : ' '}
            {d && d.values.length > 0 && <span className="mt-1 block">“{d.values.join(' · ')}”</span>}
          </DialogDescription>
        </DialogHeader>
        <select className={select} value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
          <option value="">Everyone</option>
          <option value="sent">Sent</option>
          <option value="delivered">Delivered</option>
          <option value="read">Read</option>
          <option value="failed">Failed</option>
          <option value="queued">Waiting</option>
        </select>
        <ul className="min-h-0 flex-1 divide-y divide-border overflow-y-auto rounded-lg border border-border">
          {detail.isLoading && (
            <li className="flex justify-center p-6">
              <Spinner size={24} label="Loading" />
            </li>
          )}
          {d && d.messages.length === 0 && <li className="p-6 text-center text-caption text-text-muted">Nobody here.</li>}
          {d?.messages.map((m) => (
            <li key={m.phone} className="flex items-center gap-3 px-3 py-2.5">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-caption font-semibold text-foreground">{m.name || m.phone}</span>
                <span className="block truncate text-small text-text-muted">
                  {m.name ? `${m.phone} · ` : ''}
                  {when(m.at)}
                  {m.error ? ` · ${m.error}` : ''}
                </span>
              </span>
              <Pill tone={(STATUS[m.status] ?? STATUS.queued).tone}>{(STATUS[m.status] ?? STATUS.queued).label}</Pill>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  )
}

function Stat({ icon: Icon, label, value, tone }: { icon: typeof Send; label: string; value: string; tone?: string }) {
  return (
    <Card padding="sm" className="min-w-0">
      <p className="flex items-center gap-1.5 text-small font-semibold text-text-muted">
        <Icon className="size-3.5 shrink-0" aria-hidden /> <span className="truncate">{label}</span>
      </p>
      <p className={cn('mt-0.5 truncate text-title font-extrabold text-foreground', tone)}>{value}</p>
    </Card>
  )
}

function Pill({ tone, children }: { tone: string; children: React.ReactNode }) {
  return <span className={cn('shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold', tone)}>{children}</span>
}
