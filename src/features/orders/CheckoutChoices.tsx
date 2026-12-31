/**
 * The choices a customer makes in the cart: shop or home, pickup or dine-in,
 * when, and how to pay. Drawn here once, so the cart and the preview in the
 * shop's settings always look the same.
 */
import { motion } from 'framer-motion'
import { Banknote, Bike, CheckCircle2, Clock, Smartphone, Store, Timer } from 'lucide-react'
import { cn } from '@/utils/cn'
import { TableArt } from './TableArt'
import type { PaymentChoice } from './paymentSplit'
import { SERVICE_META, type ServiceType } from './serviceTypes'

/** A stall / cart: nothing to choose, food is collected with a token. */
export function CounterShopNote() {
  return (
    <p className="flex items-center gap-2 rounded-xl bg-info-soft px-3 py-2 text-caption font-semibold text-info">
      <Store className="size-4 shrink-0" aria-hidden /> Pickup only · you’ll get a token number
    </p>
  )
}

/** Order at shop vs home delivery, for a shop that delivers. */
export function FulfilmentPicker({
  delivery,
  deliveryFee,
  onChoose,
}: {
  delivery: boolean
  deliveryFee: number
  onChoose: (next: 'shop' | 'delivery') => void
}) {
  const options = [
    { key: 'shop', label: 'Order at shop', hint: 'Pick up or eat here', icon: Store },
    {
      key: 'delivery',
      label: 'Home delivery',
      hint: deliveryFee > 0 ? `₹${deliveryFee} delivery` : 'Free delivery',
      icon: Bike,
    },
  ] as const
  return (
    <div className="space-y-2">
      <p className="text-caption font-bold text-foreground">How would you like your order?</p>
      <div
        role="radiogroup"
        className="relative grid grid-cols-2 gap-1 rounded-2xl bg-surface-muted p-1"
      >
        {options.map((opt) => {
          const active = opt.key === 'delivery' ? delivery : !delivery
          const Icon = opt.icon
          return (
            <button
              key={opt.key}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChoose(opt.key)}
              className="relative flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-left"
            >
              {active && (
                <motion.span
                  layoutId="fulfilment-pill"
                  className="absolute inset-0 rounded-xl bg-surface shadow-soft ring-1 ring-primary/40"
                  transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                />
              )}
              <span
                className={cn(
                  'relative grid size-9 shrink-0 place-items-center rounded-lg transition-colors',
                  active ? 'bg-primary text-primary-foreground' : 'bg-surface text-text-muted',
                )}
              >
                <Icon className="size-4" aria-hidden />
              </span>
              <span className="relative min-w-0">
                <span className="block text-caption font-bold text-foreground">{opt.label}</span>
                <span
                  className={cn(
                    'block truncate text-small',
                    opt.key === 'delivery' && deliveryFee === 0
                      ? 'font-semibold text-success'
                      : 'text-text-muted',
                  )}
                >
                  {opt.hint}
                </span>
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

/** Pickup / dine-in / takeaway, when the shop offers more than one. */
export function ShopModePicker({
  modes,
  value,
  onChange,
  titled,
}: {
  modes: ServiceType[]
  value: ServiceType
  onChange: (mode: ServiceType) => void
  titled: boolean
}) {
  return (
    <div className="space-y-2">
      {titled && <p className="text-caption font-medium text-foreground">How would you like it?</p>}
      <div className="grid grid-cols-2 gap-2">
        {modes.map((mode) => {
          const meta = SERVICE_META[mode]
          const Icon = meta.icon
          const active = value === mode
          return (
            <button
              key={mode}
              type="button"
              onClick={() => onChange(mode)}
              className={cn(
                'flex items-center gap-2 rounded-xl border p-3 text-left transition-colors',
                active
                  ? 'border-primary bg-primary-soft text-foreground'
                  : 'border-border bg-surface text-text-secondary hover:bg-surface-muted',
              )}
              aria-pressed={active}
            >
              <Icon
                className={cn('size-4 shrink-0', active ? 'text-primary' : 'text-text-muted')}
                aria-hidden
              />
              <span className="min-w-0">
                <span className="block text-caption font-medium text-foreground">{meta.label}</span>
                <span className="block truncate text-small text-text-muted">{meta.hint}</span>
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

/** The dine-in table, from its QR or picked. */
export function YourTableCard({
  table,
  onChange,
}: {
  table: { label: string; capacity?: number | null }
  onChange?: () => void
}) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border-2 border-primary bg-primary/10 p-3">
      <span className="grid size-14 shrink-0 place-items-center rounded-xl bg-primary p-1 text-primary-foreground">
        <TableArt seats={table.capacity} label={table.label} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-small font-semibold uppercase tracking-wide text-text-muted">
          Your table
        </span>
        <span className="block truncate text-subtitle font-extrabold text-foreground">
          {table.label}
        </span>
        {table.capacity ? (
          <span className="block text-small text-text-secondary">{table.capacity} seats</span>
        ) : null}
      </span>
      {onChange && (
        <button
          type="button"
          onClick={onChange}
          className="rounded-full border border-border bg-surface px-3 py-1.5 text-caption font-semibold text-primary"
        >
          Change
        </button>
      )}
    </div>
  )
}

/** Pickup: as soon as possible, or a time later today. */
export function PickupWhenPicker({
  value,
  onChange,
  prepMinutes,
}: {
  value: 'asap' | 'later'
  onChange: (next: 'asap' | 'later') => void
  prepMinutes: number | null
}) {
  const options = [
    {
      key: 'asap',
      label: prepMinutes ? `As soon as possible · ~${prepMinutes} min` : 'As soon as possible',
    },
    { key: 'later', label: 'Later today · pick a time' },
  ] as const
  return (
    <>
      <p className="text-caption font-bold text-foreground">When will you pick it up?</p>
      <div role="radiogroup" className="grid gap-2">
        {options.map((opt) => (
          <button
            key={opt.key}
            type="button"
            role="radio"
            aria-checked={value === opt.key}
            onClick={() => onChange(opt.key)}
            className={cn(
              'flex h-12 items-center rounded-xl border px-3.5 text-left text-caption font-semibold transition-colors',
              value === opt.key
                ? 'border-2 border-primary bg-primary-soft text-primary'
                : 'border-border bg-surface text-foreground hover:bg-surface-muted',
            )}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </>
  )
}

export function ReadyInNote({ minutes }: { minutes: number }) {
  return (
    <p className="flex items-center gap-2 rounded-xl bg-surface-muted px-3 py-2 text-caption text-text-secondary">
      <Timer className="size-4 shrink-0 text-primary" aria-hidden />
      <span>
        Ready in about <b className="text-foreground">{minutes} min</b> after the shop accepts.
        You’ll see a live timer.
      </span>
    </p>
  )
}

/** Each way to pay in the customer's words. With the shop's UPI on offer the choice is when, not how. */
function payTile(key: PaymentChoice, choices: PaymentChoice[], serviceType: ServiceType) {
  const upi = choices.includes('upi')
  const delivery = serviceType === 'delivery'
  switch (key) {
    case 'online':
      return { icon: Smartphone, title: 'Pay online', hint: 'UPI · Cards · Wallets' }
    case 'upi':
      return { icon: Smartphone, title: choices.includes('online') ? 'Pay the shop’s UPI' : 'Pay now', hint: 'UPI: GPay, PhonePe, Paytm' }
    default:
      return upi
        ? { icon: Clock, title: 'Pay later', hint: delivery ? 'When it arrives, or here before that' : 'At the shop, or here before you leave' }
        : { icon: Banknote, title: delivery ? 'Cash on delivery' : 'Pay at counter', hint: delivery ? 'Pay when it arrives' : 'Pay when you collect' }
  }
}

export function PaymentPicker({
  choices = ['online', 'cod'],
  value,
  onChange,
  serviceType,
}: {
  choices?: PaymentChoice[]
  value: PaymentChoice
  onChange: (next: PaymentChoice) => void
  serviceType: ServiceType
}) {
  return (
    <div className="space-y-2">
      <p className="text-caption font-bold text-foreground">{choices.includes('upi') ? 'When do you want to pay?' : 'Pay with'}</p>
      <div role="radiogroup" className="grid grid-cols-2 gap-2">
        {choices.map((key, i) => {
          const active = value === key
          const { icon: Icon, title, hint } = payTile(key, choices, serviceType)
          return (
            <button
              key={key}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChange(key)}
              className={cn(
                'relative flex flex-col items-start gap-1 rounded-2xl border-2 p-3 text-left transition-all active:scale-[0.98]',
                choices.length % 2 === 1 && i === choices.length - 1 && 'col-span-2',
                active
                  ? 'border-primary bg-primary-soft'
                  : 'border-border bg-surface hover:border-border-strong',
              )}
            >
              {active && (
                <CheckCircle2
                  className="absolute right-2.5 top-2.5 size-4 text-primary"
                  aria-hidden
                />
              )}
              <span
                className={cn(
                  'grid size-9 place-items-center rounded-xl',
                  active
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-surface-muted text-text-secondary',
                )}
              >
                <Icon className="size-5" aria-hidden />
              </span>
              <span className="text-caption font-bold text-foreground">
                {title}
              </span>
              <span className="text-[11px] leading-tight text-text-muted">
                {hint}
              </span>
            </button>
          )
        })}
      </div>
      <p className="text-small text-text-muted">Same price either way — no extra charges.</p>
    </div>
  )
}
