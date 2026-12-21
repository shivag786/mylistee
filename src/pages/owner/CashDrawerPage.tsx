import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowDownLeft, ArrowUpRight, FileBarChart, Lock, ReceiptText, Trash2, Wallet } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Spinner } from '@/components/feedback/Spinner'
import { ErrorState } from '@/components/feedback/ErrorState'
import { usePageTitle } from '@/hooks/usePageTitle'
import { apiClient } from '@/services/apiClient'
import { ApiError } from '@/types/api'
import { MESSAGES } from '@/constants/messages'
import { ROUTES } from '@/constants/routes'
import { toast } from '@/utils/toast'
import { cn } from '@/utils/cn'
import { timeIST } from '@/features/owner/orderStage'

interface Movement {
  id: string
  type: 'in' | 'out'
  amount: number
  reason: string
  by: string | null
  at: string | null
}

interface Closing {
  date: string
  openingCash: number
  expectedCash: number
  countedCash: number
  difference: number
  cashLeft: number
  totalSales: number
  orders: number
  note: string | null
  closedBy: string | null
  closedAt: string | null
}

interface DayReport {
  date: string
  today: string
  sales?: { orders: number; total: number; averageBill: number }
  payments: { method: string; label: string; orders: number; amount: number }[]
  openBills: { orders: number; amount: number }
  cash: { opening: number; sales: number; in: number; out: number; expected: number; movements: Movement[] }
  closing: Closing | null
}

/** The last `n` days back from `today` (Y-m-d), newest first. */
function lastDays(today: string, n: number): string[] {
  const [y, m, d] = today.split('-').map(Number)
  return Array.from({ length: n }, (_, i) => {
    const t = new Date(Date.UTC(y, m - 1, d - i))
    return t.toISOString().slice(0, 10)
  })
}

/** "Mon, 14 Dec". */
function dayName(ymd: string): string {
  return new Date(`${ymd}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })
}

const money = (n: number) => `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`
const fail = (err: unknown) => toast.error(err instanceof ApiError ? err.message : MESSAGES.errors.generic)
const KEY = ['owner', 'day-report'] as const
const ORDERS = ROUTES.owner.orders

/** Where each way of paying opens on the Orders page. */
const PAY_FILTER: Record<string, string> = { cash: 'cash', upi: 'upi', card: 'card', online: 'online', app: 'online' }

/**
 * The cash drawer for today: opening + cash sales + cash in − cash out, the
 * money by way of paying, and closing the day against a count.
 */
export function CashDrawerPage() {
  usePageTitle('Cash & day close')
  const qc = useQueryClient()
  const [entry, setEntry] = useState<'in' | 'out' | null>(null)
  const [closing, setClosing] = useState(false)
  // '' = the current business day; else a past day (Y-m-d).
  const [day, setDay] = useState('')
  const report = useQuery({
    queryKey: [...KEY, day],
    queryFn: () => apiClient.get<DayReport>('business/day-report', day ? { query: { date: day } } : undefined),
    refetchInterval: day ? false : 60_000,
    placeholderData: (prev) => prev,
  })
  const remove = useMutation({
    mutationFn: (id: string) => apiClient.delete<null>(`business/cash-movements/${id}`),
    onSuccess: () => {
      toast.success('Removed')
      void qc.invalidateQueries({ queryKey: KEY })
      void qc.invalidateQueries({ queryKey: ['owner', 'today'] })
    },
    onError: fail,
  })

  if (report.isLoading) {
    return (
      <div className="flex min-h-[40dvh] items-center justify-center">
        <Spinner size={32} label="Loading the drawer" />
      </div>
    )
  }
  if (report.isError || !report.data) return <ErrorState onRetry={() => void report.refetch()} />

  const r = report.data
  const c = r.cash
  const closed = r.closing
  const past = r.date !== r.today
  const days = lastDays(r.today, 30)

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-title font-bold text-foreground">Cash & day close</h1>
          <p className="text-caption text-text-secondary">
            {closed
              ? `${past ? dayName(r.date) : 'Day'} closed${closed.closedBy ? ` by ${closed.closedBy}` : ''} at ${timeIST(closed.closedAt)}.`
              : past
                ? `${dayName(r.date)} · not closed.`
                : 'What should be in the drawer right now.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to={ROUTES.owner.reports}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border px-3 text-caption font-semibold text-text-secondary hover:bg-surface-muted"
          >
            <FileBarChart className="size-4" aria-hidden /> Reports & history
          </Link>
          {!past && (
            <>
              <Button variant="outline" size="sm" leftIcon={<ArrowDownLeft className="size-4" />} onClick={() => setEntry('in')} disabled={Boolean(closed)}>
                Cash in
              </Button>
              <Button variant="outline" size="sm" leftIcon={<ArrowUpRight className="size-4" />} onClick={() => setEntry('out')} disabled={Boolean(closed)}>
                Cash out
              </Button>
            </>
          )}
          <Button size="sm" leftIcon={<Lock className="size-4" />} onClick={() => setClosing(true)}>
            {closed ? 'Recount' : 'Close the day'}
          </Button>
        </div>
      </header>

      {/* Which day: a drop-down on phones, quick buttons + a date box on laptops. */}
      <div className="flex flex-wrap items-center gap-2">
        <select
          value={day}
          onChange={(e) => setDay(e.target.value)}
          aria-label="Day"
          className="h-10 w-full rounded-xl border border-border bg-surface px-3 text-body font-semibold text-foreground md:hidden"
        >
          <option value="">Today</option>
          {days.slice(1).map((d, i) => (
            <option key={d} value={d}>
              {i === 0 ? `Yesterday · ${dayName(d)}` : dayName(d)}
            </option>
          ))}
        </select>
        <div className="hidden items-center gap-2 md:flex">
          {[
            ['', 'Today'],
            [days[1], 'Yesterday'],
            [days[2], dayName(days[2])],
          ].map(([v, label]) => (
            <button
              key={label}
              type="button"
              onClick={() => setDay(v)}
              className={cn(
                'h-9 rounded-full px-4 text-caption font-semibold ring-1',
                day === v ? 'bg-foreground text-background ring-foreground' : 'bg-surface text-foreground ring-border hover:bg-surface-muted',
              )}
            >
              {label}
            </button>
          ))}
          <input
            type="date"
            value={day}
            max={r.today}
            min={days[days.length - 1]}
            onChange={(e) => setDay(e.target.value === r.today ? '' : e.target.value)}
            aria-label="Pick a day"
            className="h-9 rounded-full border border-border bg-surface px-3 text-caption font-semibold text-foreground"
          />
        </div>
        {report.isFetching && <Spinner size={16} label="Loading" />}
      </div>

      <section className="grid gap-3 md:grid-cols-[1.2fr_1fr]">
        <Card padding="md" className="bg-slate-800 text-white">
          <p className="flex items-center gap-2 text-caption font-bold text-slate-300">
            <Wallet className="size-4" aria-hidden /> Cash in drawer
          </p>
          <p className="mt-1 text-[2rem] font-extrabold leading-tight">{money(c.expected)}</p>
          <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1 text-caption sm:grid-cols-4">
            <Row label="Opening (left at the last close)" value={money(c.opening)} />
            <Row label="Cash sales" value={`+ ${money(c.sales)}`} />
            <Row label="Cash in" value={`+ ${money(c.in)}`} />
            <Row label="Cash out" value={`− ${money(c.out)}`} />
          </dl>
          {closed && (
            <p className={cn('mt-3 rounded-lg px-3 py-2 text-caption font-semibold', closed.difference === 0 ? 'bg-emerald-500/20 text-emerald-200' : 'bg-rose-500/20 text-rose-200')}>
              Counted {money(closed.countedCash)} ·{' '}
              {closed.difference === 0 ? 'matches' : closed.difference > 0 ? `${money(closed.difference)} extra` : `${money(-closed.difference)} short`}
              {' '}· left for tomorrow {money(closed.cashLeft)}
            </p>
          )}
        </Card>

        <Card padding="md">
          <h2 className="mb-2 text-body font-bold text-foreground">Money {past ? 'that day' : 'today'} by way of paying</h2>
          {r.payments.length === 0 ? (
            <p className="text-caption text-text-secondary">No paid bills yet.</p>
          ) : (
            <ul className="divide-y divide-border/60">
              {r.payments.map((p) => (
                <li key={p.method}>
                  <Link
                    to={p.method === 'credit' ? ROUTES.owner.khata : `${ORDERS}?tab=completed&payment=${PAY_FILTER[p.method] ?? ''}`}
                    className="flex items-center gap-2 py-2 text-caption hover:text-primary"
                  >
                    <span className="flex-1 text-text-secondary">
                      {p.label} · {p.orders} {p.orders === 1 ? 'bill' : 'bills'}
                    </span>
                    <span className="font-bold text-foreground">{money(p.amount)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {r.sales && (
            <p className="mt-2 border-t border-border/60 pt-2 text-caption font-bold text-foreground">
              Total {money(r.sales.total)} · {r.sales.orders} bills
            </p>
          )}
          {r.openBills.orders > 0 && (
            <Link to={`${ORDERS}?payment=unpaid`} className="mt-2 flex items-center gap-1.5 rounded-lg bg-orange-50 px-3 py-2 text-caption font-semibold text-orange-800">
              <ReceiptText className="size-4" aria-hidden /> {r.openBills.orders} open {r.openBills.orders === 1 ? 'bill' : 'bills'} · {money(r.openBills.amount)} still to collect
            </Link>
          )}
        </Card>
      </section>

      <Card padding="md">
        <h2 className="mb-2 text-body font-bold text-foreground">Cash in & out {past ? 'that day' : 'today'}</h2>
        {c.movements.length === 0 ? (
          <p className="text-caption text-text-secondary">Nothing yet. Use Cash out for shop expenses (milk, gas, change to the bank) so the count matches.</p>
        ) : (
          <ul className="divide-y divide-border/60">
            {c.movements.map((m) => (
              <li key={m.id} className="flex items-center gap-3 py-2 text-caption">
                <span className={cn('rounded-full px-2 py-0.5 text-small font-bold', m.type === 'in' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-700')}>
                  {m.type === 'in' ? 'In' : 'Out'}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold text-foreground">{m.reason}</span>
                  <span className="text-small text-text-muted">
                    {timeIST(m.at)}
                    {m.by ? ` · ${m.by}` : ''}
                  </span>
                </span>
                <span className="font-bold text-foreground">{money(m.amount)}</span>
                {!closed && !past && (
                  <Button variant="ghost" size="sm" aria-label="Remove" onClick={() => remove.mutate(m.id)} disabled={remove.isPending}>
                    <Trash2 className="size-4" />
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>

      {entry && <MovementDialog type={entry} onClose={() => setEntry(null)} />}
      {closing && <CloseDialog date={r.date} expected={c.expected} previous={closed} onClose={() => setClosing(false)} />}
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-slate-400">{label}</dt>
      <dd className="font-bold">{value}</dd>
    </div>
  )
}

function MovementDialog({ type, onClose }: { type: 'in' | 'out'; onClose: () => void }) {
  const qc = useQueryClient()
  const [amount, setAmount] = useState('')
  const [reason, setReason] = useState('')
  const save = useMutation({
    mutationFn: () => apiClient.post<Movement>('business/cash-movements', { type, amount: Number(amount), reason: reason.trim() }),
    onSuccess: () => {
      toast.success('Saved')
      void qc.invalidateQueries({ queryKey: KEY })
      void qc.invalidateQueries({ queryKey: ['owner', 'today'] })
      onClose()
    },
    onError: fail,
  })
  const valid = Number(amount) >= 1 && reason.trim().length > 0

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>{type === 'in' ? 'Cash in' : 'Cash out'}</DialogTitle>
          <DialogDescription>{type === 'in' ? 'Change added to the drawer, money from the owner…' : 'Shop expenses or money taken to the bank.'}</DialogDescription>
        </DialogHeader>
        <div className="space-y-1">
          <Label htmlFor="cm-amount">Amount *</Label>
          <Input id="cm-amount" inputMode="decimal" autoFocus value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="cm-reason">Reason *</Label>
          <Input id="cm-reason" value={reason} maxLength={120} placeholder={type === 'in' ? 'Change for the day' : 'Milk, gas, vegetables…'} onChange={(e) => setReason(e.target.value)} />
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => save.mutate()} disabled={!valid} isLoading={save.isPending}>
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function CloseDialog({ date, expected, previous, onClose }: { date: string; expected: number; previous: Closing | null; onClose: () => void }) {
  const qc = useQueryClient()
  const [counted, setCounted] = useState(previous ? String(previous.countedCash) : '')
  const [left, setLeft] = useState(previous ? String(previous.cashLeft) : '')
  const [note, setNote] = useState(previous?.note ?? '')
  const diff = counted === '' ? null : Math.round((Number(counted) - expected) * 100) / 100
  const save = useMutation({
    mutationFn: () =>
      apiClient.post<DayReport>('business/day-close', {
        date,
        countedCash: Number(counted),
        cashLeft: left === '' ? undefined : Number(left),
        note: note.trim() || undefined,
      }),
    onSuccess: () => {
      toast.success('Day closed')
      void qc.invalidateQueries({ queryKey: KEY })
      void qc.invalidateQueries({ queryKey: ['owner', 'today'] })
      onClose()
    },
    onError: fail,
  })

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>{previous ? 'Recount the drawer' : 'Close the day'}</DialogTitle>
          <DialogDescription>Count the cash in the drawer. It should be {money(expected)}.</DialogDescription>
        </DialogHeader>
        <div className="space-y-1">
          <Label htmlFor="dc-counted">Cash counted *</Label>
          <Input id="dc-counted" inputMode="decimal" autoFocus value={counted} onChange={(e) => setCounted(e.target.value.replace(/[^\d.]/g, ''))} />
          {diff !== null && (
            <p className={cn('text-small font-semibold', diff === 0 ? 'text-success' : 'text-destructive')}>
              {diff === 0 ? 'Matches' : diff > 0 ? `${money(diff)} extra` : `${money(-diff)} short`}
            </p>
          )}
        </div>
        <div className="space-y-1">
          <Label htmlFor="dc-left">Left in the drawer for tomorrow</Label>
          <Input id="dc-left" inputMode="decimal" placeholder="All of it" value={left} onChange={(e) => setLeft(e.target.value.replace(/[^\d.]/g, ''))} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="dc-note">Note</Label>
          <Input id="dc-note" value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} />
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => save.mutate()} disabled={counted === ''} isLoading={save.isPending}>
            {previous ? 'Save recount' : 'Close the day'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
