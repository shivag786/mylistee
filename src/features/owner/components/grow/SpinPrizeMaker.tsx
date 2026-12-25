import { AlertTriangle, Gift, IndianRupee, Plus } from 'lucide-react'
import { REWARDS_NAME } from '@/constants/rewardsName'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { SegmentedControl } from '@/components/navigation/SegmentedControl'
import type { PublicOffer } from '@/features/businesses/publicTypes'
import type { Product } from '@/features/owner/productTypes'
import { HOW_OFTEN, type HowOften } from '@/features/owner/spinBuilder'
import {
  LOW_PROFIT_SHARE,
  dishPrice,
  fairOff,
  giftsFor,
  oftenFor,
  spinPrize,
  type SpinDraft,
  type SpinPrize,
  type SpinTarget,
  type SpinWin,
} from '@/features/owner/spinIdeas'
import { SpinnerWheel } from '@/features/spinner/components/SpinnerWheel'
import { wheelSlices } from '@/features/spinner/wheel'
import { CustomerPreview, WithPreview } from '../CustomerPreview'
import { GiveLine } from './SpinIdeas'
import { rupees } from './growTime'

const SELECT =
  'h-11 w-full min-w-0 rounded-xl border border-border bg-surface px-3 text-body text-foreground outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20'

interface SpinPrizeMakerProps {
  draft: SpinDraft
  onDraft: (draft: SpinDraft) => void
  targets: SpinTarget[]
  products: Product[]
  /** Prizes already on the wheel, for the preview. */
  onWheel: PublicOffer[]
  saving: boolean
  onAdd: (prize: SpinPrize) => void
}

/** Make a prize on a dish or combo in three picks, with the wheel drawn live. */
export function SpinPrizeMaker({
  draft,
  onDraft,
  targets,
  products,
  onWheel,
  saving,
  onAdd,
}: SpinPrizeMakerProps) {
  const target = targets.find((t) => t.key === draft.target)
  const gifts = target ? giftsFor(target, products) : []
  const prize = spinPrize(draft, targets, products)
  const exists =
    prize !== null && onWheel.some((p) => p.title.toLowerCase() === prize.title.toLowerCase())
  const combos = targets.filter((t) => t.kind === 'combo')
  const dishes = targets.filter((t) => t.kind === 'product')

  /** A new dish or combo starts from a fair amount and a gift that fits it. */
  function pickTarget(key: string) {
    const next = targets.find((t) => t.key === key)
    if (!next) return
    const amount = fairOff(next)
    const gift = giftsFor(next, products)[0]
    onDraft({
      target: key,
      win: gift ? draft.win : 'off',
      amount: String(amount),
      gift: gift?.id ?? '',
      often: oftenFor(draft.win === 'free' && gift ? dishPrice(gift) : amount),
    })
  }

  function pickWin(win: SpinWin) {
    const gift = gifts.find((g) => g.id === draft.gift) ?? gifts[0]
    onDraft({
      ...draft,
      win,
      gift: gift?.id ?? '',
      often: oftenFor(win === 'free' && gift ? dishPrice(gift) : Number(draft.amount) || 0),
    })
  }

  const option = (t: SpinTarget) => (
    <option key={t.key} value={t.key}>
      {t.name} · {rupees(t.price)}
    </option>
  )

  return (
    <Card padding="sm" className="sm:p-5">
      <WithPreview
        preview={
          <CustomerPreview
            note={
              prize
                ? `After winning, it is saved in their Listee ${REWARDS_NAME} with a code to show at your shop.`
                : undefined
            }
          >
            <div className="-m-3 space-y-3 bg-stage p-4 text-center text-white">
              <p className="text-body-lg font-extrabold">
                Spin &amp; <span className="text-stage-gold">win</span>
              </p>
              <SpinnerWheel
                label={prize?.title ?? 'your prizes'}
                slices={wheelSlices([
                  ...(prize && !exists
                    ? [
                        {
                          id: 'draft',
                          title: prize.title,
                          description: null,
                          type: prize.type,
                          typeLabel: '',
                          rewardValue: prize.rewardValue,
                          imageUrl: null,
                        },
                      ]
                    : []),
                  ...onWheel,
                ])}
                className="mx-auto w-full max-w-56"
              />
              <p className="rounded-2xl bg-stage-gold px-3 py-2 text-caption font-extrabold text-stage-ink">
                {prize ? prize.title : 'Your prize shows here'}
              </p>
            </div>
          </CustomerPreview>
        }
      >
        <div className="space-y-1.5">
          <Label htmlFor="spin-target">1. On which combo or dish?</Label>
          <select
            id="spin-target"
            className={SELECT}
            value={target ? draft.target : ''}
            onChange={(e) => pickTarget(e.target.value)}
          >
            {!target && <option value="">Pick one…</option>}
            {combos.length > 0 && <optgroup label="Combos">{combos.map(option)}</optgroup>}
            <optgroup label="Dishes">{dishes.map(option)}</optgroup>
          </select>
        </div>

        <div className="space-y-2">
          <Label>2. What do they win?</Label>
          <SegmentedControl<SpinWin>
            ariaLabel="What do they win?"
            className="w-full"
            options={[
              {
                value: 'off',
                label: (
                  <span className="inline-flex items-center gap-1.5">
                    <IndianRupee className="size-4" aria-hidden /> Money off
                  </span>
                ),
              },
              {
                value: 'free',
                label: (
                  <span className="inline-flex items-center gap-1.5">
                    <Gift className="size-4" aria-hidden /> Free dish with it
                  </span>
                ),
              },
            ]}
            value={draft.win}
            onChange={pickWin}
          />
          {draft.win === 'off' ? (
            <Input
              type="number"
              inputMode="numeric"
              min={1}
              step={1}
              value={draft.amount}
              placeholder="₹ off"
              aria-label="How many ₹ off"
              onChange={(e) =>
                onDraft({
                  ...draft,
                  amount: e.target.value,
                  often: oftenFor(Number(e.target.value) || 0),
                })
              }
            />
          ) : gifts.length > 0 ? (
            <select
              className={SELECT}
              value={draft.gift}
              aria-label="Which dish is free"
              onChange={(e) => {
                const gift = gifts.find((g) => g.id === e.target.value)
                onDraft({
                  ...draft,
                  gift: e.target.value,
                  often: gift ? oftenFor(dishPrice(gift)) : draft.often,
                })
              }}
            >
              {gifts.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name} · {rupees(dishPrice(g))}
                </option>
              ))}
            </select>
          ) : (
            <p className="text-caption text-text-secondary">
              No cheaper dish to give free with this. Pick “Money off” or a bigger dish.
            </p>
          )}
          {target && draft.win === 'off' && !prize && (
            <p role="alert" className="text-caption font-medium text-destructive">
              Type a whole number from 1 to {Math.ceil(target.price) - 1}.
            </p>
          )}
        </div>

        <div className="space-y-2">
          <Label>3. How often should it come?</Label>
          <SegmentedControl<HowOften>
            ariaLabel="How often should it come?"
            className="w-full"
            options={(Object.keys(HOW_OFTEN) as HowOften[]).map((h) => ({
              value: h,
              label: HOW_OFTEN[h].label,
            }))}
            value={draft.often}
            onChange={(often) => onDraft({ ...draft, often })}
          />
          <p className="text-small text-text-muted">{HOW_OFTEN[draft.often].hint}</p>
        </div>

        {prize && (
          <div className="space-y-2 rounded-xl bg-surface-muted px-4 py-3">
            <GiveLine prize={prize} />
            {prize.share > LOW_PROFIT_SHARE && (
              <p className="flex items-start gap-1.5 text-small font-semibold text-destructive">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
                Careful: you give away {prize.share}% of the full price.
              </p>
            )}
          </div>
        )}

        <Button
          fullWidth
          leftIcon={<Plus className="size-5" />}
          disabled={!prize || exists}
          isLoading={saving}
          onClick={() => prize && onAdd(prize)}
        >
          {exists ? 'Already on the wheel' : 'Add to wheel'}
        </Button>
      </WithPreview>
    </Card>
  )
}
