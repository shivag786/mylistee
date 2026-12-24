import { AnimatePresence, motion } from 'framer-motion'
import { Gift, Package, Plus, Tag } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { ROUTES } from '@/constants/routes'
import { HOW_OFTEN } from '@/features/owner/spinBuilder'
import type { SpinPrize } from '@/features/owner/spinIdeas'
import { rupees } from './growTime'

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
export function GiveLine({ prize }: { prize: SpinPrize }) {
  return (
    <p className="text-small text-text-secondary">
      Customer pays <b className="text-success">{rupees(prize.pays)}</b> · you give{' '}
      {prize.gift ? 'a dish worth ' : ''}
      <b className="text-foreground">{rupees(prize.give)}</b>
    </p>
  )
}

interface SpinIdeasProps {
  ideas: SpinPrize[]
  hasCombos: boolean
  /** A prize is being saved. */
  busy: boolean
  onAdd: (prize: SpinPrize) => void
  onChange: (prize: SpinPrize) => void
}

/** Ready prizes from the shop's own dishes and combos: add in one tap, or change first. */
export function SpinIdeas({ ideas, hasCombos, busy, onAdd, onChange }: SpinIdeasProps) {
  return (
    <div className="space-y-3">
      <ul className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
        <AnimatePresence initial={false}>
          {ideas.map((idea) => (
            <motion.li
              key={idea.title}
              layout
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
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
                <div className="mt-auto flex items-center justify-between gap-2">
                  <span className="rounded-full bg-surface-muted px-2.5 py-1 text-small font-semibold text-text-secondary">
                    Comes {HOW_OFTEN[idea.draft.often].label.toLowerCase()}
                  </span>
                  <span className="flex gap-1">
                    <Button variant="ghost" size="sm" onClick={() => onChange(idea)}>
                      Change
                    </Button>
                    <Button
                      size="sm"
                      leftIcon={<Plus className="size-4" />}
                      disabled={busy}
                      aria-label={`Add ${idea.title}`}
                      onClick={() => onAdd(idea)}
                    >
                      Add
                    </Button>
                  </span>
                </div>
              </Card>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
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
