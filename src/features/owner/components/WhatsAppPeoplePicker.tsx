/**
 * Tick the customers an offer goes to: search by name or number, filter by
 * group, tick all shown. Only the shop's own people are listed (followers,
 * past customers, its customer book).
 */
import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Search } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Checkbox } from '@/components/ui/checkbox'
import { Spinner } from '@/components/feedback/Spinner'
import { apiClient } from '@/services/apiClient'
import { cn } from '@/utils/cn'

export interface OfferPerson {
  phone: string
  name: string | null
  groups: string[]
  optedOut: boolean
  monthFull: boolean
}

const GROUPS: { key: string; label: string }[] = [
  { key: 'all', label: 'Everyone' },
  { key: 'followers', label: 'Followers' },
  { key: 'customers', label: 'Ordered from you' },
  { key: 'lapsed', label: 'Not ordered in 30 days' },
  { key: 'occasions', label: 'Birthday / anniversary this week' },
  { key: 'book', label: 'Customer book' },
]
const GROUP_TAG: Record<string, string> = {
  followers: 'Follower',
  customers: 'Ordered',
  lapsed: '30+ days',
  occasions: '🎂 This week',
  book: 'Book',
}

function usePeople(enabled: boolean) {
  return useQuery({
    queryKey: ['owner', 'whatsapp-people'],
    queryFn: () => apiClient.get<{ people: OfferPerson[] }>('business/whatsapp/people').then((r) => r.people),
    enabled,
    staleTime: 60_000,
  })
}

export function WhatsAppPeoplePicker({
  open,
  value,
  onClose,
  onDone,
}: {
  open: boolean
  value: string[]
  onClose: () => void
  onDone: (phones: string[]) => void
}) {
  const people = usePeople(open)
  const [picked, setPicked] = useState<Set<string>>(new Set(value))
  const [group, setGroup] = useState('all')
  const [q, setQ] = useState('')

  const shown = useMemo(() => {
    const term = q.trim().toLowerCase()
    return (people.data ?? []).filter(
      (p) =>
        (group === 'all' || p.groups.includes(group)) &&
        (!term || (p.name ?? '').toLowerCase().includes(term) || p.phone.includes(term.replace(/\D/g, '') || '\u0000')),
    )
  }, [people.data, group, q])
  const canSend = (p: OfferPerson) => !p.optedOut && !p.monthFull
  const sendable = shown.filter(canSend)
  const allShownPicked = sendable.length > 0 && sendable.every((p) => picked.has(p.phone))

  function toggle(phone: string) {
    const next = new Set(picked)
    if (next.has(phone)) next.delete(phone)
    else next.add(phone)
    setPicked(next)
  }
  function toggleShown() {
    const next = new Set(picked)
    sendable.forEach((p) => (allShownPicked ? next.delete(p.phone) : next.add(p.phone)))
    setPicked(next)
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex max-h-[92dvh] w-[calc(100vw-1.5rem)] max-w-lg flex-col gap-3 p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle>Choose customers</DialogTitle>
          <DialogDescription>{picked.size} chosen. Only people who can get offers from you can be ticked.</DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-muted" aria-hidden />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name or mobile" className="pl-9" aria-label="Search customers" />
          </div>
          <select
            value={group}
            onChange={(e) => setGroup(e.target.value)}
            aria-label="Group"
            className="h-10 rounded-lg border border-border bg-surface px-2 text-caption font-semibold text-foreground sm:w-48"
          >
            {GROUPS.map((g) => (
              <option key={g.key} value={g.key}>
                {g.label}
              </option>
            ))}
          </select>
        </div>

        <label className="flex items-center gap-2 rounded-lg bg-surface-muted px-3 py-2 text-caption font-semibold">
          <Checkbox checked={allShownPicked} onCheckedChange={toggleShown} disabled={sendable.length === 0} />
          Tick all shown ({sendable.length})
        </label>

        <ul className="min-h-0 flex-1 divide-y divide-border overflow-y-auto rounded-lg border border-border">
          {people.isLoading && (
            <li className="flex justify-center p-6">
              <Spinner size={24} label="Loading customers" />
            </li>
          )}
          {!people.isLoading && shown.length === 0 && <li className="p-6 text-center text-caption text-text-muted">Nobody here.</li>}
          {shown.map((p) => {
            const ok = canSend(p)
            return (
              <li key={p.phone}>
                <label className={cn('flex cursor-pointer items-center gap-3 px-3 py-2.5', !ok && 'cursor-not-allowed opacity-50')}>
                  <Checkbox checked={picked.has(p.phone)} onCheckedChange={() => ok && toggle(p.phone)} disabled={!ok} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-caption font-semibold text-foreground">{p.name || 'No name'}</span>
                    <span className="block text-small text-text-muted">
                      {p.phone}
                      {p.optedOut ? ' · replied STOP' : p.monthFull ? ' · got enough offers this month' : ''}
                    </span>
                  </span>
                  <span className="hidden shrink-0 flex-wrap justify-end gap-1 sm:flex">
                    {p.groups.filter((g) => g !== 'customers' || !p.groups.includes('lapsed')).map((g) => (
                      <span key={g} className="rounded-full bg-surface-muted px-2 py-0.5 text-[11px] font-medium text-text-secondary">
                        {GROUP_TAG[g] ?? g}
                      </span>
                    ))}
                  </span>
                </label>
              </li>
            )
          })}
        </ul>

        <DialogFooter className="flex-row gap-2">
          <Button variant="ghost" className="flex-1 sm:flex-none" onClick={() => setPicked(new Set())}>
            Clear
          </Button>
          <Button className="flex-1 sm:flex-none" onClick={() => onDone([...picked])}>
            Use {picked.size} {picked.size === 1 ? 'customer' : 'customers'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
