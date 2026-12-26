import { useMemo, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { AlertTriangle, CheckCircle2, Package, Plus, RotateCcw, Utensils } from 'lucide-react'
import { Link } from 'react-router-dom'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { SkeletonList } from '@/components/feedback/skeletons'
import { toast } from '@/utils/toast'
import { ApiError } from '@/types/api'
import { MESSAGES } from '@/constants/messages'
import { ROUTES } from '@/constants/routes'
import { CustomerPreview } from '@/features/games/components/CustomerPreview'
import { SPIN_LINE } from '@/features/games/gameLooks'
import { useCombos } from '@/features/owner/hooks/useCombos'
import { ownerKeys, useOffers, useUpdateOffer } from '@/features/owner/hooks/useOwner'
import { useProducts } from '@/features/owner/hooks/useProducts'
import { growKeys, useSpinAgain } from '@/features/owner/hooks/useGrow'
import { addNotNow, notNowTitles } from '@/features/owner/spinNotNow'
import { offerService } from '@/features/owner/services/offerService'
import type { GrowSummary } from '@/features/owner/services/growService'
import { prizeParts, spinIdeas, spinTargets, type PrizeParts, type SpinDraft } from '@/features/owner/spinIdeas'
import type { Offer, OfferFormValues, OfferType } from '@/features/owner/types'
import { OfferForm } from '../OfferForm'
import { RunningList } from './RunningList'
import { SpinIdeas } from './SpinIdeas'
import { SpinPrizeSheet, type SpinPrizeOn } from './SpinPrizeSheet'
import { limitsLabel, limitsOf, limitsValues } from '@/features/owner/prizeTime'
import { momentText } from '@/utils/timeLeft'
import { BetterLuckCard } from './BetterLuckCard'
import { KeepOnCard } from './KeepOnCard'
import { PlayTimesCard } from './PlayTimesCard'
import { rupees, tillLabel } from './growTime'

const MAKE: { on: SpinPrizeOn; label: string; hint: string; icon: typeof Package }[] = [
  { on: 'product', label: 'Single item', hint: '₹ or % off on one item', icon: Utensils },
  { on: 'combo', label: 'Create combo', hint: 'Items together, your price', icon: Package },
]

interface PrizeIdea {
  title: string
  type: OfferType
  rewardValue: string
  /** 1 rarely · 3 sometimes · 6 often (cheap prizes land more often). */
  weight: number
}

/**
 * Spin tab: prizes run every day while the shop is open, until they are stopped,
 * and the wheel needs a few of them. Shows its state, its hours and day off, the
 * last prizes to run again, a
 * prize to make on one item or a combo, the prizes on the wheel with Stop, then
 * ready ones on the shop's own menu and quick ones. Who played is in the report.
 */
export function SpinTab({ spin }: { spin: GrowSummary['spin'] }) {
  const qc = useQueryClient()
  const { data: products, isLoading: loadingDishes } = useProducts()
  const { data: combos, isLoading: loadingCombos } = useCombos()
  const { data: offers } = useOffers()
  const [custom, setCustom] = useState('')
  const [hidden, setHidden] = useState(notNowTitles)
  const again = useSpinAgain()
  const dayPrizes = spin.prizes
  // Set for a later day: listed too, so nothing the shop made is out of sight.
  const listed = [
    ...spin.prizes.map((p) => ({ ...p, live: true, begins: undefined })),
    ...spin.upcoming.map((p) => ({ ...p, wins: 0, leftToday: null, live: false })),
  ]
  /** Some were started with an end date: the wheel would stop then. */
  const ends = spin.running ? spin.endsAt : null
  const need = Math.max(0, spin.minPrizes - dayPrizes.length)

  // What a prize can be on.
  const targets = useMemo(
    () => spinTargets(products ?? [], combos ?? []),
    [products, combos],
  )
  const menuIdeas = useMemo(
    () =>
      spinIdeas(
        targets,
        products ?? [],
        // "Not now" makes room for the next dish.
        [...dayPrizes.map((p) => p.title), ...hidden],
      ),
    [targets, products, dayPrizes, hidden],
  )
  const [making, setMaking] = useState<{ on: SpinPrizeOn; start: SpinDraft | null } | null>(null)
  const [editing, setEditing] = useState<{ offer: Offer; parts: PrizeParts | null } | null>(null)
  const update = useUpdateOffer()

  /** One made from the menu opens on the same screen again; any other in the plain form. */
  function openEdit(id: string) {
    const offer = offers?.find((o) => o.id === id)
    if (!offer) return void toast.error(MESSAGES.errors.generic)
    setEditing({ offer, parts: prizeParts(offer, targets, products ?? []) })
  }

  async function saveEdit(values: Partial<OfferFormValues>) {
    if (!editing) return
    await update.mutateAsync({ id: editing.offer.id, values })
    void qc.invalidateQueries({ queryKey: growKeys.games })
    await qc.invalidateQueries({ queryKey: growKeys.summary })
  }
  // The wheel's words live on the offer, not in the Grow summary.
  const onWheel = dayPrizes.map((p) => ({
    id: p.id,
    title: p.title,
    description: null,
    type: '',
    typeLabel: '',
    rewardValue: offers?.find((o) => o.id === p.id)?.rewardValue ?? null,
    imageUrl: null,
  }))

  // Cheap menu items make good free prizes; plus a small ₹ and % off.
  const ideas = useMemo<PrizeIdea[]>(() => {
    const have = new Set(dayPrizes.map((p) => p.title.toLowerCase()))
    const cheap = (products ?? [])
      .filter((p) => p.isVisible && p.inStock && p.sellingPrice > 0)
      .sort((a, b) => a.sellingPrice - b.sellingPrice)
      .slice(0, 4)
      .map<PrizeIdea>((p) => ({
        title: `Free ${p.name}`,
        type: 'free_item',
        rewardValue: p.name,
        weight: p.sellingPrice <= 60 ? 3 : 1,
      }))
    return [
      ...cheap,
      { title: '₹20 off next bill', type: 'flat' as const, rewardValue: '20', weight: 3 },
      { title: '10% off next bill', type: 'percentage' as const, rewardValue: '10', weight: 2 },
    ].filter((i) => !have.has(i.title.toLowerCase()))
  }, [products, dayPrizes])

  const add = useMutation({
    mutationFn: ({ title, type, rewardValue, weight, when }: PrizeIdea & { when?: ReturnType<typeof limitsValues> }) =>
      offerService.create({ title, type, rewardValue, weight, always: true, ...when }),
    onSuccess: (o) => {
      toast.success(o.isLive ? `“${o.title}” is on the wheel` : `“${o.title}” is set`)
      void qc.invalidateQueries({ queryKey: ownerKeys.offers })
      void qc.invalidateQueries({ queryKey: growKeys.games })
      // Stay busy until the idea has left the list, so a second tap can not add it twice.
      return qc.invalidateQueries({ queryKey: growKeys.summary })
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.reason : MESSAGES.errors.generic),
  })

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
        {need > 0 ? (
          <div
            role="status"
            className="flex items-start gap-3 rounded-card bg-warning-soft px-4 py-3"
          >
            <AlertTriangle className="mt-0.5 size-5 shrink-0 text-warning" aria-hidden />
            <div>
              <p className="text-body font-bold text-foreground">
                Spin is OFF · approve {need} more{' '}
                {need === 1 ? 'prize' : 'prizes'} to switch it on
              </p>
              <p className="text-caption text-text-secondary">
                The wheel needs at least {spin.minPrizes} prizes.
              </p>
            </div>
          </div>
        ) : (
          <div
            role="status"
            className="flex items-start gap-3 rounded-card bg-success-soft px-4 py-3"
          >
            <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-success" aria-hidden />
            <div>
              <p className="text-body font-bold text-foreground">
                Spin is ON · {dayPrizes.length} prizes
              </p>
              {spin.prizeUntil && (
                <p className="text-caption text-text-secondary">
                  A prize won now works {tillLabel(spin.prizeUntil)}.
                </p>
              )}
            </div>
          </div>
        )}
      </motion.div>

      {ends && <KeepOnCard game="spin" endsAt={ends} />}
      <PlayTimesCard times={spin.times} />

      {need === 0 && (
        <CustomerPreview name="Spin & Win" line={SPIN_LINE} action="Spin" times={spin.times} />
      )}

      {need > 0 && spin.again.length > 0 && (
        <Card padding="sm" className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div className="min-w-0">
            <p className="text-body font-bold text-foreground">Run your last prizes again?</p>
            <p className="break-words text-caption text-text-secondary">{spin.again.join(' · ')}</p>
          </div>
          <Button
            className="shrink-0"
            leftIcon={<RotateCcw className="size-4" />}
            isLoading={again.isPending}
            onClick={() => again.mutate()}
          >
            Run them every day
          </Button>
        </Card>
      )}

      {targets.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-body-lg font-bold text-foreground">Make your own prize</h2>
          <div className="grid grid-cols-2 gap-3">
            {MAKE.map(({ on, label, hint, icon: Icon }) => (
              <motion.button
                key={on}
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={() => setMaking({ on, start: null })}
                className="flex min-h-20 flex-col gap-2 rounded-card border-2 border-primary/30 bg-surface p-3 text-left shadow-soft outline-none hover:border-primary focus-visible:ring-2 focus-visible:ring-primary sm:flex-row sm:items-center sm:gap-3 sm:p-4"
              >
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
                  <Icon className="size-6" aria-hidden />
                </span>
                <span className="min-w-0">
                  <span className="block text-body font-bold leading-tight text-foreground">
                    {label}
                  </span>
                  <span className="block text-small text-text-secondary">{hint}</span>
                </span>
              </motion.button>
            ))}
          </div>
        </section>
      )}

      <section className="space-y-3">
        <h2 className="text-body-lg font-bold text-foreground">On the wheel</h2>
        <RunningList
          empty={`No prizes yet. Approve ${spin.minPrizes} below.`}
          onEdit={(row) => openEdit(row.id)}
          rows={listed.map((p) => ({
            type: 'prize',
            id: p.id,
            name: p.title,
            sub:
              [limitsLabel(p), typeof p.leftToday === 'number' && `${p.leftToday} left today`]
                .filter(Boolean)
                .join(' · ') || null,
            used: `Won ${p.wins} ${p.wins === 1 ? 'time' : 'times'}`,
            live: p.live,
            endsAt: p.until ?? null,
            starts: p.begins ? `Starts ${momentText(p.begins)}` : undefined,
          }))}
        />
      </section>

      <Card padding="sm" className="py-0 sm:px-5">
        <Accordion type="single" collapsible defaultValue="ideas">
          <AccordionItem value="ideas">
            <AccordionTrigger className="min-h-12 items-center hover:no-underline">
              <span className="min-w-0">
                <span className="block text-body-lg font-bold text-foreground">
                  Prize ideas from your menu
                </span>
                <span className="block text-caption font-normal text-text-secondary">
                  Approve one and it is on every day.
                </span>
              </span>
            </AccordionTrigger>
            <AccordionContent>
              {loadingDishes || loadingCombos ? (
                <SkeletonList rows={2} />
              ) : targets.length === 0 ? (
                <p className="text-caption text-text-secondary">
                  Ideas come from your dishes.{' '}
                  <Link to={ROUTES.owner.products} className="font-semibold text-primary hover:underline">
                    Add a dish first
                  </Link>
                </p>
              ) : (
                <SpinIdeas
                  ideas={menuIdeas}
                  hasCombos={targets.some((t) => t.kind === 'combo')}
                  busy={add.isPending}
                  onAdd={(p) => add.mutate(p)}
                  onNotNow={(p) => setHidden(addNotNow(p.title))}
                  onChange={(p) => {
                    setMaking({ on: p.target.kind, start: p.draft })
                  }}
                />
              )}
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      </Card>

      {making && (
        <SpinPrizeSheet
          on={making.on}
          start={making.start}
          targets={targets}
          products={products ?? []}
          onWheel={onWheel}
          saving={add.isPending}
          onSave={(p, when, done) => add.mutate({ ...p, when }, { onSuccess: done })}
          onClose={() => setMaking(null)}
        />
      )}

      {editing?.parts && (
        <SpinPrizeSheet
          key={editing.offer.id}
          limits={limitsOf(editing.offer)}
          on={editing.parts.draft?.target.startsWith('product:') ? 'product' : 'combo'}
          start={null}
          edit={editing.parts}
          targets={targets}
          products={products ?? []}
          onWheel={onWheel.filter((p) => p.id !== editing.offer.id)}
          saving={update.isPending}
          onSave={(p, when, done) =>
            void saveEdit({
              ...when,
              always: true,
              title: p.title,
              type: p.type,
              rewardValue: p.rewardValue,
              weight: p.weight,
            })
              .then(() => {
                toast.success('Prize changed')
                done()
              })
              .catch((err) =>
                toast.error(err instanceof ApiError ? err.reason : MESSAGES.errors.generic),
              )
          }
          onClose={() => setEditing(null)}
        />
      )}
      <Sheet
        open={editing !== null && !editing.parts}
        onOpenChange={(open) => !open && setEditing(null)}
      >
        <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-md">
          <SheetHeader>
            <SheetTitle>Edit prize</SheetTitle>
            <SheetDescription>Prizes already won stay as they were.</SheetDescription>
          </SheetHeader>
          <div className="p-4">
            {editing && !editing.parts && (
              <OfferForm
                offer={editing.offer}
                onSubmit={saveEdit}
                onDone={() => setEditing(null)}
                submitting={update.isPending}
              />
            )}
          </div>
        </SheetContent>
      </Sheet>

      <BetterLuckCard spin={spin} />

      <section className="space-y-3">
        <h2 className="text-body-lg font-bold text-foreground">Quick prizes</h2>
        <Card padding="sm" className="space-y-3 sm:p-5">
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
            {ideas.map((i) => (
              <Button
                key={i.title}
                variant="outline"
                size="sm"
                className="h-auto min-h-9 min-w-0 justify-start whitespace-normal px-3 py-1.5 text-left leading-tight sm:max-w-full sm:px-4"
                leftIcon={<Plus className="size-4" />}
                disabled={add.isPending}
                onClick={() => add.mutate(i)}
              >
                {i.title}
              </Button>
            ))}
          </div>
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              const t = custom.trim()
              if (!t) return
              add.mutate(
                { title: t, type: 'free_item', rewardValue: t, weight: 2 },
                { onSuccess: () => setCustom('') },
              )
            }}
          >
            <Input
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
              maxLength={80}
              className="min-w-0 flex-1"
              placeholder="Your own prize"
              aria-label="Your own prize"
            />
            <Button type="submit" className="shrink-0" disabled={!custom.trim() || add.isPending}>
              Add
            </Button>
          </form>
          {(products?.length ?? 0) > 0 && (
            <p className="text-small text-text-muted">
              Cheapest items first, so prizes cost you little (from{' '}
              {rupees(Math.min(...(products ?? []).map((p) => p.sellingPrice || Infinity)))}).
            </p>
          )}
        </Card>
        <Link
          to={ROUTES.owner.offers}
          className="inline-block text-caption font-semibold text-primary hover:underline"
        >
          All spin prizes and settings
        </Link>
      </section>
    </div>
  )
}
