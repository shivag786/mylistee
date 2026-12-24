import { useMemo, useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { AlertTriangle, CheckCircle2, Plus } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { SkeletonList } from '@/components/feedback/skeletons'
import { toast } from '@/utils/toast'
import { ApiError } from '@/types/api'
import { MESSAGES } from '@/constants/messages'
import { ROUTES } from '@/constants/routes'
import { useCombos } from '@/features/owner/hooks/useCombos'
import { ownerKeys, useOffers } from '@/features/owner/hooks/useOwner'
import { useProducts } from '@/features/owner/hooks/useProducts'
import { growKeys } from '@/features/owner/hooks/useGrow'
import { offerService } from '@/features/owner/services/offerService'
import type { GrowSummary } from '@/features/owner/services/growService'
import { spinIdeas, spinTargets, type SpinDraft } from '@/features/owner/spinIdeas'
import type { OfferType } from '@/features/owner/types'
import { RunningList } from './RunningList'
import { SpinIdeas } from './SpinIdeas'
import { SpinPrizeMaker } from './SpinPrizeMaker'
import { UntilPicker } from './UntilPicker'
import { dayFromToday, rupees, untilDate, type UntilChoice } from './growTime'

interface PrizeIdea {
  title: string
  type: OfferType
  rewardValue: string
  /** 1 rarely · 3 sometimes · 6 often (cheap prizes land more often). */
  weight: number
}

/**
 * Spin tab: the wheel needs at least 3 live prizes. Shows the count, the
 * players and wins, each prize with Stop, then prizes to add: ready ones on the
 * shop's own dishes and combos, a maker with the wheel drawn live, and quick ones.
 */
export function SpinTab({ spin }: { spin: GrowSummary['spin'] }) {
  const qc = useQueryClient()
  const { data: products, isLoading: loadingDishes } = useProducts()
  const { data: combos, isLoading: loadingCombos } = useCombos()
  const { data: offers } = useOffers()
  const [choice, setChoice] = useState<UntilChoice>('today')
  const [date, setDate] = useState(dayFromToday(2))
  const [custom, setCustom] = useState('')
  const need = Math.max(0, spin.minPrizes - spin.prizes.length)

  // Prizes on a dish or combo. The maker opens on the first idea.
  const until = untilDate(choice, date)
  const targets = useMemo(
    () => spinTargets(products ?? [], combos ?? [], until),
    [products, combos, until],
  )
  const menuIdeas = useMemo(
    () =>
      spinIdeas(
        targets,
        products ?? [],
        spin.prizes.map((p) => p.title),
      ),
    [targets, products, spin.prizes],
  )
  const [picked, setPicked] = useState<SpinDraft | null>(null)
  const draft: SpinDraft = picked ??
    menuIdeas[0]?.draft ?? { target: '', win: 'off', amount: '', gift: '', often: 'sometimes' }
  const maker = useRef<HTMLElement>(null)
  // The wheel's words live on the offer, not in the Grow summary.
  const onWheel = spin.prizes.map((p) => ({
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
    const have = new Set(spin.prizes.map((p) => p.title.toLowerCase()))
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
  }, [products, spin.prizes])

  const add = useMutation({
    mutationFn: (i: PrizeIdea) =>
      offerService.create({
        title: i.title,
        type: i.type,
        rewardValue: i.rewardValue,
        weight: i.weight,
        startsAt: dayFromToday(0),
        endsAt: until,
      }),
    onSuccess: (o) => {
      toast.success(`Added “${o.title}”`)
      void qc.invalidateQueries({ queryKey: growKeys.summary })
      void qc.invalidateQueries({ queryKey: ownerKeys.offers })
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : MESSAGES.errors.generic),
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
                Add {need} more {need === 1 ? 'prize' : 'prizes'} to start the wheel
              </p>
              <p className="text-caption text-text-secondary">
                The wheel needs at least {spin.minPrizes} prizes. Customers can't spin until then.
              </p>
            </div>
          </div>
        ) : (
          <div
            role="status"
            className="flex items-start gap-3 rounded-card bg-success-soft px-4 py-3"
          >
            <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-success" aria-hidden />
            <p className="text-body font-bold text-foreground">
              Spin is on · {spin.prizes.length} prizes on the wheel
            </p>
          </div>
        )}
      </motion.div>

      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        {[
          ['Spins', spin.spins],
          ['Today', spin.spinsToday],
          ['Players', spin.players],
        ].map(([label, n]) => (
          <Card key={label} padding="sm" className="text-center sm:p-5">
            <p className="text-title font-extrabold text-foreground">{n}</p>
            <p className="text-caption text-text-secondary">{label}</p>
          </Card>
        ))}
      </div>

      <section className="space-y-3">
        <h2 className="text-body-lg font-bold text-foreground">On the wheel</h2>
        <RunningList
          empty="No prizes yet. Add 3 below."
          rows={spin.prizes.map((p) => ({
            type: 'prize',
            id: p.id,
            name: p.title,
            used: `Won ${p.wins} times`,
            endsAt: p.endsAt,
          }))}
        />
      </section>

      <section className="space-y-3">
        <div>
          <h2 className="text-body-lg font-bold text-foreground">Prize ideas from your menu</h2>
          <p className="text-caption text-text-secondary">
            They must buy the dish or combo to use the prize, so every win brings a bill.
          </p>
        </div>
        <Card
          padding="sm"
          className="[&>div]:flex [&>div]:flex-wrap [&>div]:items-center [&>div]:gap-3 [&>div]:space-y-0 [&>div]:border-t-0 [&>div]:pt-0"
        >
          <UntilPicker
            name="new prizes"
            choice={choice}
            date={date}
            onChange={(c, d) => {
              setChoice(c)
              setDate(d)
            }}
          />
          <p className="mt-2 text-small text-text-muted">
            For every prize you add below. Customers can win it and use it till then.
          </p>
        </Card>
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
            onChange={(p) => {
              setPicked(p.draft)
              maker.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
            }}
          />
        )}
      </section>

      {targets.length > 0 && (
        <section ref={maker} className="scroll-mt-20 space-y-3">
          <h2 className="text-body-lg font-bold text-foreground">Make your own</h2>
          <SpinPrizeMaker
            draft={draft}
            onDraft={setPicked}
            targets={targets}
            products={products ?? []}
            onWheel={onWheel}
            saving={add.isPending}
            onAdd={(p) => add.mutate(p, { onSuccess: () => setPicked(null) })}
          />
        </section>
      )}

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
                <span className="line-clamp-2">{i.title}</span>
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
