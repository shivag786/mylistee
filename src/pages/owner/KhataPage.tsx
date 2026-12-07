import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowDownLeft, ArrowUpRight, NotebookPen, Plus, Search, Trash2 } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Spinner } from '@/components/feedback/Spinner'
import { ErrorState } from '@/components/feedback/ErrorState'
import { EmptyState } from '@/components/feedback/EmptyState'
import { usePageTitle } from '@/hooks/usePageTitle'
import { apiClient } from '@/services/apiClient'
import { ApiError } from '@/types/api'
import { MESSAGES } from '@/constants/messages'
import { toast } from '@/utils/toast'
import { formatRelative } from '@/utils/format'
import { cn } from '@/utils/cn'

interface KhataCustomer {
  phone: string
  name: string | null
  balance: number
  given: number
  entries: number
  lastAt: string | null
}

interface KhataEntry {
  id: string
  type: 'credit' | 'payment'
  amount: number
  method: 'cod' | 'upi' | 'card' | null
  note: string | null
  order: { id: string; token: string; invoiceNo: string | null } | null
  by: string | null
  at: string | null
  removable: boolean
}

interface Ledger {
  phone: string
  name: string | null
  balance: number
  entries: KhataEntry[]
}

const money = (n: number) => `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`
const fail = (err: unknown) => toast.error(err instanceof ApiError ? err.message : MESSAGES.errors.generic)
const METHOD: Record<string, string> = { cod: 'Cash', upi: 'UPI', card: 'Card' }

/**
 * Khata (udhaar book): who owes the shop and how much. Bills put on khata at
 * the counter land here; money paid back is written in (cash goes into
 * today's drawer for the day close).
 */
export function KhataPage() {
  usePageTitle('Khata')
  const [search, setSearch] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['owner', 'khata', search.trim()],
    queryFn: () =>
      apiClient.get<{ customers: KhataCustomer[]; totalDue: number }>('business/khata', { query: { search: search.trim() || undefined } }),
  })

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-title font-bold text-foreground">Khata (udhaar)</h1>
          <p className="text-caption text-text-secondary">Bills put on khata at the counter, and money paid back.</p>
        </div>
        <Button size="md" variant="outline" leftIcon={<Plus className="size-4" />} onClick={() => setAdding(true)}>
          Write old udhaar
        </Button>
      </header>

      <Card padding="md" className="flex flex-wrap items-center gap-4">
        <NotebookPen className="size-6 text-warning" aria-hidden />
        <div>
          <p className="text-caption text-text-secondary">Customers owe you</p>
          <p className="text-title font-extrabold text-foreground">{money(data?.totalDue ?? 0)}</p>
        </div>
        <div className="relative ml-auto w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-muted" aria-hidden />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name or mobile" className="pl-9" aria-label="Search khata" />
        </div>
      </Card>

      {isLoading ? (
        <div className="flex min-h-[30dvh] items-center justify-center">
          <Spinner size={32} label="Loading khata" />
        </div>
      ) : isError ? (
        <ErrorState onRetry={() => void refetch()} />
      ) : !data?.customers.length ? (
        <EmptyState
          icon={<NotebookPen className="size-7" />}
          title={search ? 'Nobody found' : 'Khata is empty'}
          description={search ? undefined : 'At the POS, pick “Split / card / khata” → Khata to put a bill on a customer’s khata.'}
        />
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {data.customers.map((c) => (
            <li key={c.phone}>
              <button
                type="button"
                onClick={() => setOpen(c.phone)}
                className="flex w-full items-center gap-3 rounded-2xl border border-border bg-surface p-3 text-left shadow-soft hover:border-primary"
              >
                <span className="grid size-11 shrink-0 place-items-center rounded-full bg-warning-soft text-body font-bold text-warning">
                  {(c.name ?? c.phone).slice(0, 1).toUpperCase()}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-body font-bold text-foreground">{c.name ?? c.phone}</span>
                  <span className="block text-small text-text-secondary">
                    {c.phone}
                    {c.lastAt ? ` · ${formatRelative(c.lastAt)}` : ''}
                  </span>
                </span>
                <span className={cn('text-body font-extrabold', c.balance > 0 ? 'text-destructive' : 'text-success')}>
                  {c.balance > 0 ? money(c.balance) : 'Settled'}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {open && <LedgerDialog phone={open} onClose={() => setOpen(null)} />}
      {adding && (
        <EntryDialog
          title="Write old udhaar"
          type="credit"
          onClose={() => setAdding(false)}
          onSaved={(phone) => {
            setAdding(false)
            setOpen(phone)
          }}
        />
      )}
    </div>
  )
}

function LedgerDialog({ phone, onClose }: { phone: string; onClose: () => void }) {
  const qc = useQueryClient()
  const key = ['owner', 'khata', 'ledger', phone]
  const { data, isLoading } = useQuery({ queryKey: key, queryFn: () => apiClient.get<Ledger>(`business/khata/${phone}`) })
  const [paying, setPaying] = useState(false)
  const remove = useMutation({
    mutationFn: (id: string) => apiClient.delete<Ledger>(`business/khata/entries/${id}`),
    onSuccess: (l) => {
      qc.setQueryData(key, l)
      void qc.invalidateQueries({ queryKey: ['owner', 'khata'] })
      toast.success('Removed')
    },
    onError: fail,
  })

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92dvh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{data?.name ?? phone}</DialogTitle>
          <DialogDescription>
            {phone} · {data ? (data.balance > 0 ? `owes ${money(data.balance)}` : 'nothing due') : '…'}
          </DialogDescription>
        </DialogHeader>
        {data && data.balance > 0 && (
          <Button variant="success" size="md" onClick={() => setPaying(true)}>
            Money received
          </Button>
        )}
        {isLoading || !data ? (
          <div className="flex justify-center py-8">
            <Spinner size={24} label="Loading" />
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {data.entries.map((e) => (
              <li key={e.id} className="flex items-center gap-3 py-2.5">
                {e.type === 'credit' ? (
                  <ArrowUpRight className="size-5 shrink-0 text-destructive" aria-label="Udhaar" />
                ) : (
                  <ArrowDownLeft className="size-5 shrink-0 text-success" aria-label="Paid back" />
                )}
                <span className="min-w-0 flex-1">
                  <span className="block text-caption font-semibold text-foreground">
                    {e.type === 'credit' ? (e.order ? `Bill #${e.order.token}` : 'Udhaar') : `Paid · ${METHOD[e.method ?? 'cod'] ?? 'Cash'}`}
                  </span>
                  <span className="block truncate text-small text-text-secondary">
                    {[e.note && !e.order ? e.note : null, e.by, e.at ? formatRelative(e.at) : null].filter(Boolean).join(' · ')}
                  </span>
                </span>
                <span className={cn('text-caption font-bold', e.type === 'credit' ? 'text-destructive' : 'text-success')}>
                  {e.type === 'credit' ? '+' : '−'}
                  {money(e.amount)}
                </span>
                {e.removable && (
                  <button
                    type="button"
                    aria-label="Remove this line"
                    onClick={() => remove.mutate(e.id)}
                    disabled={remove.isPending}
                    className="grid size-8 place-items-center rounded-full text-text-muted hover:bg-destructive-soft hover:text-destructive"
                  >
                    <Trash2 className="size-4" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
        {paying && data && (
          <EntryDialog
            title={`Money received from ${data.name ?? phone}`}
            type="payment"
            phone={phone}
            max={data.balance}
            onClose={() => setPaying(false)}
            onSaved={() => setPaying(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function EntryDialog({
  title,
  type,
  phone: fixedPhone,
  max,
  onClose,
  onSaved,
}: {
  title: string
  type: 'credit' | 'payment'
  phone?: string
  max?: number
  onClose: () => void
  onSaved: (phone: string) => void
}) {
  const qc = useQueryClient()
  const [phone, setPhone] = useState(fixedPhone ?? '')
  const [name, setName] = useState('')
  const [amount, setAmount] = useState(max ? String(max) : '')
  const [method, setMethod] = useState<'cod' | 'upi' | 'card'>('cod')
  const [note, setNote] = useState('')
  const save = useMutation({
    mutationFn: () =>
      apiClient.post<Ledger>(`business/khata/${phone}`, {
        type,
        amount: Number(amount),
        method: type === 'payment' ? method : undefined,
        name: name.trim() || undefined,
        note: note.trim() || undefined,
      }),
    onSuccess: (l) => {
      qc.setQueryData(['owner', 'khata', 'ledger', l.phone], l)
      void qc.invalidateQueries({ queryKey: ['owner', 'khata'] })
      toast.success(type === 'payment' ? 'Payment saved' : 'Udhaar added')
      onSaved(l.phone)
    },
    onError: fail,
  })
  const valid = /^[6-9]\d{9}$/.test(phone) && Number(amount) >= 1 && (max === undefined || Number(amount) <= max)

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{type === 'payment' ? 'Cash goes into today’s cash drawer.' : 'Udhaar from before Listee, so the book starts right.'}</DialogDescription>
        </DialogHeader>
        {!fixedPhone && (
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label htmlFor="kh-phone">Mobile *</Label>
              <Input id="kh-phone" inputMode="numeric" value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="kh-name">Name</Label>
              <Input id="kh-name" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
            </div>
          </div>
        )}
        <div className="space-y-1">
          <Label htmlFor="kh-amount">Amount *</Label>
          <Input id="kh-amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))} />
        </div>
        {type === 'payment' && (
          <div className="flex gap-1.5" role="radiogroup" aria-label="Paid by">
            {(['cod', 'upi', 'card'] as const).map((m) => (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={method === m}
                onClick={() => setMethod(m)}
                className={cn('flex-1 rounded-xl border-2 py-2 text-caption font-bold', method === m ? 'border-primary bg-primary-soft text-primary' : 'border-border')}
              >
                {METHOD[m]}
              </button>
            ))}
          </div>
        )}
        <Input value={note} maxLength={160} placeholder="Note (optional)" onChange={(e) => setNote(e.target.value)} aria-label="Note" />
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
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
