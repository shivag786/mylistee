import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, ChevronDown, Gift, Package, Pencil, Tag } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { ROUTES } from '@/constants/routes'
import { HOW_OFTEN } from '@/features/owner/spinBuilder'
import type { NewPrize, SpinPrize } from '@/features/owner/spinIdeas'
import { formatRupees } from '@/features/wallet/coinMoney'

/** The dish or combo photo; its icon when there is none. */
function Photo({ url, kind }: { url: string | null; kind: 'combo' | 'product' | 'gift' }) {
  const Icon = kind === 'combo' ? Package : kind === 'gift' ? Gift : Tag
  return (
    <span className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-xl bg-primary-soft text-primary">
      {url ? (
        <img src={url} alt="" loading="lazy" className="size-full object-cover" />
      ) : (
        <Icon className="size-6" aria-hidden />
      )}
    </span>
  )
}

/** What the shop gives and what still comes in, for one use of the prize. */
export function GiveLine({ prize }: { prize: NewPrize }) {
  return (
    <p className="text-small text-text-secondary">
      Customer pays <b className="text-success">{formatRupees(prize.pays)}</b> · you give{' '}
      {prize.gift ? 'a dish worth ' : ''}
      <b className="text-foreground">{formatRupees(prize.give)}</b>
    </p>
  )
}

/** Ideas on screen at first, and how many each "Show more" adds. */
const FIRST = 2
const MORE = 3

interface SpinIdeasProps {
  ideas: SpinPrize[]
  hasCombos: boolean
  /** A prize is being saved. */
  busy: boolean
  onAdd: (prize: SpinPrize) => void
  onChange: (prize: SpinPrize) => void
  onNotNow: (prize: SpinPrize) => void
}

/** Ready prizes from the shop's own dishes and combos: approve in one tap, edit first, or not now. */
export function SpinIdeas({ ideas, hasCombos, busy, onAdd, onChange, onNotNow }: SpinIdeasProps) {
  const [shown, setShown] = useState(FIRST)
  const more = Math.min(MORE, ideas.length - shown)
  return (
    <div className="space-y-3">
      <ul className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
        <AnimatePresence initial={false}>
          {ideas.slice(0, shown).map((idea) => (
            <motion.li
              key={idea.title}
              layout
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, pointerEvents: 'none' }}
            >
              <Card padding="sm" className="flex h-full flex-col gap-3">
                <div className="flex items-start gap-3">
                  <div className="flex shrink-0 -space-x-5">
                    <Photo url={idea.target.imageUrl} kind={idea.target.kind} />
                    {idea.gift && <Photo url={idea.gift.imageUrl} kind="gift" />}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="break-words text-body font-bold leading-tight text-foreground">
                      {idea.title}
                    </p>
                    <GiveLine prize={idea} />
                  </div>
                </div>
                <div className="mt-auto space-y-3">
                  <span className="inline-block rounded-full bg-surface-muted px-2.5 py-1 text-small font-semibold text-text-secondary">
                    Comes {HOW_OFTEN[idea.draft.often].label.toLowerCase()}
                  </span>
                  <div className="grid grid-cols-[1.4fr_1fr_1fr] gap-2">
                    <Button
                      size="sm"
                      variant="success"
                      className="px-2"
                      leftIcon={<Check className="size-4" />}
                      disabled={busy}
                      aria-label={`Approve ${idea.title}`}
                      onClick={() => onAdd(idea)}
                    >
                      Approve
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="px-2"
                      leftIcon={<Pencil className="size-4" />}
                      aria-label={`Edit ${idea.title}`}
                      onClick={() => onChange(idea)}
                    >
                      Edit
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="whitespace-nowrap px-2"
                      aria-label={`Not now: ${idea.title}`}
                      onClick={() => onNotNow(idea)}
                    >
                      Not now
                    </Button>
                  </div>
                </div>
              </Card>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
      {more > 0 && (
        <Button
          variant="outline"
          fullWidth
          rightIcon={<ChevronDown className="size-4" />}
          onClick={() => setShown(shown + MORE)}
        >
          Show {more} more
        </Button>
      )}
      {ideas.length === 0 && (
        <p className="text-caption text-text-secondary">
          No more ideas for this day. Make your own prize above.
        </p>
      )}
      {!hasCombos && (
        <p className="text-caption text-text-secondary">
          Want “something free with a combo”?{' '}
          <Link to={ROUTES.owner.combos} className="font-semibold text-primary hover:underline">
            Make a combo first
          </Link>
        </p>
      )}
    </div>
  )
}
