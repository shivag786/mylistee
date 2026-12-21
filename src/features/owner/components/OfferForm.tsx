import { useEffect, useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useOwnerBusiness, useSubscription } from '../hooks/useOwner'
import { useProducts } from '../hooks/useProducts'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { TextField } from '@/components/forms/TextField'
import { ImageUploadField } from '@/components/forms/ImageUploadField'
import { toast } from '@/utils/toast'
import { cn } from '@/utils/cn'
import { ApiError } from '@/types/api'
import {
  OFFER_TYPE_OPTIONS,
  defaultOfferDates,
  offerSchema,
  type OfferSchema,
} from '../offerSchema'
import {
  HOW_OFTEN,
  READY_WHEELS,
  SPIN_KINDS,
  howOftenOf,
  spinText,
  wheelFor,
  type HowOften,
  type SpinKind,
  type WheelId,
} from '../spinBuilder'
import type { Offer, OfferFormValues, OfferType } from '../types'

/** Add whole days to a yyyy-mm-dd string, returning yyyy-mm-dd. */
function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00`)
  if (Number.isNaN(d.getTime())) return iso
  d.setDate(d.getDate() + days)
  return d.toISOString().slice(0, 10)
}

/** Prefill values for a brand-new offer (e.g. from a suggestion). */
export type OfferSeed = Partial<Pick<OfferFormValues, 'title' | 'type' | 'rewardValue'>>

interface OfferFormProps {
  offer?: Offer
  /** Prefill a *new* offer without switching to edit mode. */
  seed?: OfferSeed
  onSubmit: (values: OfferFormValues) => Promise<unknown>
  onDone: () => void
  submitting: boolean
}

function initialValues(offer?: Offer, seed?: OfferSeed): OfferSchema {
  const dates = defaultOfferDates()
  return {
    title: offer?.title ?? seed?.title ?? '',
    type: offer?.type ?? seed?.type ?? 'percentage',
    rewardValue: offer?.rewardValue ?? seed?.rewardValue ?? '',
    description: offer?.description ?? '',
    startsAt: offer?.startsAt ?? dates.startsAt,
    endsAt: offer?.endsAt ?? dates.endsAt,
    totalQuantity: offer?.totalQuantity != null ? String(offer.totalQuantity) : '',
  }
}

/** The number in "20% OFF" / "₹50 off", for editing an old offer. */
function numberIn(text: string | null | undefined): string {
  return text?.match(/\d+(\.\d+)?/)?.[0] ?? ''
}

/**
 * Create / edit a spinner reward. Pick what they win, type one number (or pick
 * a dish), say how often — the wheel text writes itself. A new offer can also
 * fill the whole wheel from a ready set for cafes, bakeries or restaurants.
 */
export function OfferForm({ offer, seed, onSubmit, onDone, submitting }: OfferFormProps) {
  const [image, setImage] = useState<File | null>(null)
  const form = useForm<OfferSchema>({
    resolver: zodResolver(offerSchema),
    defaultValues: initialValues(offer, seed),
    mode: 'onTouched',
  })

  // The plan caps how long an offer can run (see the end date below).
  const { data: sub } = useSubscription()
  const maxDays = sub?.plan?.limits.maxOfferDays ?? null
  const capped = typeof maxDays === 'number'
  const startsAt = form.watch('startsAt')

  useEffect(() => {
    if (typeof maxDays === 'number' && startsAt) {
      form.setValue('endsAt', addDays(startsAt, maxDays), { shouldValidate: true })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startsAt, maxDays])

  const type = form.watch('type')
  const title = form.watch('title')
  const rewardValue = form.watch('rewardValue')
  const kind: SpinKind | 'other' = SPIN_KINDS.some((k) => k.type === type)
    ? (type as SpinKind)
    : 'other'

  const [amount, setAmount] = useState(() => numberIn(offer?.rewardValue ?? seed?.rewardValue))
  const [item, setItem] = useState('')
  const [minBill, setMinBill] = useState('')
  const [often, setOften] = useState<HowOften>(() => howOftenOf(offer?.weight ?? 3))
  // Old offers and ideas keep their words until the owner changes the reward.
  const [autoText, setAutoText] = useState(!offer && !seed?.title)
  const [moreOpen, setMoreOpen] = useState(false)

  const { data: products } = useProducts()
  const dishes = useMemo(
    () => (products ?? []).filter((p) => p.isVisible).map((p) => p.name),
    [products],
  )

  useEffect(() => {
    if (!autoText || kind === 'other') return
    const text = spinText(kind, { amount, item, minBill })
    form.setValue('title', text.title, { shouldValidate: text.title.length > 0 })
    form.setValue('rewardValue', text.reward)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoText, kind, amount, item, minBill])

  function pickKind(t: OfferType) {
    form.setValue('type', t)
    setAutoText(true)
  }

  async function submit(values: OfferSchema) {
    try {
      await onSubmit({ ...values, image, weight: HOW_OFTEN[often].weight })
      toast.success(offer ? 'Offer updated' : 'Offer created')
      onDone()
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Could not save the offer.')
    }
  }

  // Ready wheels: make six rewards at once.
  const { data: business } = useOwnerBusiness()
  const [filling, setFilling] = useState<WheelId | null>(null)
  async function fillWheel(id: WheelId) {
    setFilling(id)
    const dates = { startsAt: form.getValues('startsAt'), endsAt: form.getValues('endsAt') }
    let made = 0
    try {
      for (const slice of READY_WHEELS[id].slices) {
        const text = spinText(slice.kind, slice)
        await onSubmit({
          title: text.title,
          type: slice.kind,
          rewardValue: text.reward,
          ...dates,
          weight: HOW_OFTEN[slice.often].weight,
        })
        made++
      }
      toast.success('Wheel ready', `${made} rewards added`)
      onDone()
    } catch (err) {
      toast.error(
        made > 0 ? `${made} added, then stopped` : 'Could not make the wheel',
        err instanceof ApiError ? err.message : undefined,
      )
    } finally {
      setFilling(null)
    }
  }
  const suggested = wheelFor(business?.category?.slug)

  const needsAmount = kind === 'percentage' || kind === 'flat' || kind === 'cashback'
  const needsItem = kind === 'free_item' || kind === 'bogo'
  const err = form.formState.errors
  // With auto text, an empty title means the amount or item is still missing.
  const missing = autoText && !!err.title
  const moreShown = moreOpen || (!!err.title && !autoText)

  return (
    <form onSubmit={form.handleSubmit(submit)} className="space-y-5">
      {!offer && !seed && (
        <div className="rounded-2xl border border-dashed border-primary/40 bg-primary/5 p-3">
          <p className="text-sm font-semibold">Quick start: fill the whole wheel</p>
          <p className="mb-2 text-xs text-text-secondary">
            6 ready rewards. You can change or turn off any later.
          </p>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(READY_WHEELS) as WheelId[]).map((id) => (
              <Button
                key={id}
                type="button"
                size="sm"
                variant={id === suggested ? 'primary' : 'outline'}
                isLoading={filling === id}
                disabled={filling !== null}
                onClick={() => void fillWheel(id)}
              >
                {READY_WHEELS[id].label}
              </Button>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-2">
        <Label>What do they win?</Label>
        <div className="grid grid-cols-3 gap-2">
          {SPIN_KINDS.map((k) => (
            <button
              key={k.type}
              type="button"
              onClick={() => pickKind(k.type)}
              aria-pressed={type === k.type}
              className={cn(
                'flex flex-col items-center gap-0.5 rounded-xl border px-2 py-2.5 text-center text-xs font-medium transition-colors',
                type === k.type
                  ? 'border-primary bg-primary/10 text-primary'
                  : 'border-border text-text-secondary hover:bg-surface-muted',
              )}
            >
              <span className="text-lg leading-none" aria-hidden>
                {k.icon}
              </span>
              {k.label}
            </button>
          ))}
        </div>
        {kind === 'other' && (
          <Select
            value={type}
            onValueChange={(v) => form.setValue('type', v as OfferSchema['type'])}
          >
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {OFFER_TYPE_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={o.value}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        {kind !== 'other' && (
          <button
            type="button"
            className="text-xs text-text-muted underline"
            onClick={() => pickKind('combo')}
          >
            Other kinds (combo, festival, wallet)
          </button>
        )}
      </div>

      {needsAmount && (
        <TextField
          label={
            kind === 'percentage'
              ? 'How much % off?'
              : kind === 'cashback'
                ? 'Cashback ₹'
                : 'How many ₹ off?'
          }
          type="number"
          inputMode="numeric"
          min={1}
          placeholder={kind === 'percentage' ? '10' : '50'}
          value={amount}
          onChange={(e) => {
            setAmount(e.target.value)
            setAutoText(true)
          }}
        />
      )}
      {needsItem && (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="offer-item">
            {kind === 'bogo' ? 'Buy 1 get 1 on which item?' : 'Which item free?'}
          </Label>
          <input
            id="offer-item"
            list="offer-dishes"
            value={item}
            placeholder={dishes[0] ? `e.g. ${dishes[0]}` : 'e.g. Cold coffee'}
            onChange={(e) => {
              setItem(e.target.value)
              setAutoText(true)
            }}
            className="h-11 w-full rounded-xl border border-border bg-surface px-4 text-body outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20"
          />
          <datalist id="offer-dishes">
            {dishes.map((d) => (
              <option key={d} value={d} />
            ))}
          </datalist>
        </div>
      )}
      {missing && (needsAmount || needsItem) && (
        <p className="-mt-3 text-xs font-medium text-danger">
          {needsAmount ? 'Type the amount first.' : 'Type the item first.'}
        </p>
      )}
      {(needsAmount || kind === 'free_item') && (
        <TextField
          label="Only on bills over ₹ (optional)"
          type="number"
          inputMode="numeric"
          placeholder="e.g. 300"
          value={minBill}
          onChange={(e) => {
            setMinBill(e.target.value)
            setAutoText(true)
          }}
        />
      )}

      <div className="space-y-2">
        <Label>How often should it come?</Label>
        <div className="grid grid-cols-3 gap-2">
          {(Object.keys(HOW_OFTEN) as HowOften[]).map((h) => (
            <button
              key={h}
              type="button"
              onClick={() => setOften(h)}
              aria-pressed={often === h}
              className={cn(
                'rounded-xl border px-2 py-2 text-sm font-medium',
                often === h
                  ? 'border-primary bg-primary/10 text-primary'
                  : 'border-border text-text-secondary hover:bg-surface-muted',
              )}
            >
              {HOW_OFTEN[h].label}
            </button>
          ))}
        </div>
        <p className="text-xs text-text-muted">{HOW_OFTEN[often].hint}</p>
      </div>

      {/* What the customer sees on the wheel. */}
      <div className="rounded-2xl bg-gradient-to-br from-primary/15 to-warning/15 p-4 text-center">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-text-muted">
          On the wheel
        </p>
        <p className="mt-1 text-xl font-extrabold text-primary">{rewardValue || '—'}</p>
        <p className="text-sm text-text-secondary">{title || 'Pick what they win'}</p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <TextField
          label="Starts"
          type="date"
          error={err.startsAt?.message}
          {...form.register('startsAt')}
        />
        <TextField
          label="Ends"
          type="date"
          readOnly={capped}
          hint={
            capped
              ? `Auto: ${maxDays} day${maxDays === 1 ? '' : 's'} (${sub?.plan?.name ?? 'your'} plan)`
              : undefined
          }
          error={err.endsAt?.message}
          {...form.register('endsAt')}
        />
      </div>

      <button
        type="button"
        className="text-sm font-semibold text-primary"
        onClick={() => setMoreOpen((o) => !o)}
        aria-expanded={moreShown}
      >
        {moreShown ? '− Hide' : '+ Change the text, limit, photo'}
      </button>
      {moreShown && (
        <div className="space-y-4">
          <TextField
            label="Offer title"
            placeholder="e.g. 20% off your bill"
            error={err.title?.message}
            {...form.register('title', { onChange: () => setAutoText(false) })}
          />
          <TextField
            label="Big text on the wheel"
            placeholder="e.g. 20% OFF"
            error={err.rewardValue?.message}
            {...form.register('rewardValue', { onChange: () => setAutoText(false) })}
          />
          <TextField
            label="How many in total? (optional)"
            type="number"
            inputMode="numeric"
            placeholder="Leave blank for no limit"
            error={err.totalQuantity?.message}
            {...form.register('totalQuantity')}
          />
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="offer-desc">Terms (optional)</Label>
            <textarea
              id="offer-desc"
              rows={3}
              className="w-full rounded-xl border border-border bg-surface px-4 py-3 text-body text-foreground outline-none transition-colors placeholder:text-text-muted focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20"
              {...form.register('description')}
            />
          </div>
          <ImageUploadField
            label="Offer image (optional)"
            aspect="cover"
            value={image}
            previewUrl={offer?.imageUrl}
            onChange={setImage}
          />
        </div>
      )}

      <Button type="submit" fullWidth isLoading={submitting}>
        {offer ? 'Save changes' : 'Add to wheel'}
      </Button>
    </form>
  )
}
