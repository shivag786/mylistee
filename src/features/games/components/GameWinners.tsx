import { Trophy } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { untilLabel } from '@/features/owner/components/grow/growTime'
import type { GamePage, GameWinner } from '../types'

const STATUS: Record<
  GameWinner['status'],
  { tone: 'success' | 'neutral' | 'warning'; label: string }
> = {
  active: { tone: 'warning', label: 'Not used yet' },
  redeemed: { tone: 'success', label: 'Used' },
  expired: { tone: 'neutral', label: 'Expired' },
}

const when = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        hour: 'numeric',
        minute: '2-digit',
      })
    : ''

/** Which customers won, what, and whether they came back to use it. */
export function GameWinners({ page, onPage }: { page: GamePage; onPage: (page: number) => void }) {
  const { current, last, total } = page.page
  return (
    <section className="space-y-3" aria-label="Winners">
      <h2 className="text-body-lg font-bold text-foreground">
        Who won{total > 0 && ` (${total})`}
      </h2>
      {page.winners.length === 0 ? (
        <p className="flex items-center gap-3 rounded-card border border-dashed border-border px-4 py-5 text-caption text-text-secondary">
          <Trophy className="size-6 shrink-0 text-gold" aria-hidden />
          {page.running
            ? 'No winner yet. Tell customers to scan your QR and play.'
            : 'Winners come here once the game is on.'}
        </p>
      ) : (
        <Card padding="none">
          <ul className="divide-y divide-border">
            {page.winners.map((w) => (
              <li key={w.id} className="flex items-center gap-3 px-4 py-3">
                <span
                  className="grid size-10 shrink-0 place-items-center rounded-full bg-gold-soft text-body font-extrabold text-gold-foreground"
                  aria-hidden
                >
                  {w.name.charAt(0).toUpperCase()}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-body font-bold text-foreground">
                    {w.name}
                  </span>
                  <span className="block break-words text-caption text-text-secondary">{w.prize}</span>
                </span>
                <span className="shrink-0 text-right">
                  <Badge tone={STATUS[w.status].tone}>{STATUS[w.status].label}</Badge>
                  <span className="mt-1 block text-small text-text-secondary">
                    {w.status === 'active' && w.expiresAt
                      ? untilLabel(w.expiresAt)
                      : when(w.usedAt ?? w.wonAt)}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}
      {last > 1 && (
        <div className="flex items-center justify-between gap-3">
          <Button
            variant="outline"
            size="sm"
            disabled={current <= 1}
            onClick={() => onPage(current - 1)}
          >
            Newer
          </Button>
          <span className="text-caption text-text-secondary">
            {current} of {last}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={current >= last}
            onClick={() => onPage(current + 1)}
          >
            Older
          </Button>
        </div>
      )}
    </section>
  )
}
