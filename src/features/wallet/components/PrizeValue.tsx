import { cn } from '@/utils/cn'
import { formatRupees } from '../coinMoney'
import { savedOn, type PrizePrices } from '../prizeSaving'

/** What it normally costs, struck, and what the winner pays, big; with the saving beside it. */
export function PrizeValue({ prize, className }: { prize: PrizePrices; className?: string }) {
  const saved = savedOn(prize)
  if (saved === null) return null
  const free = prize.payPrice === 0
  return (
    <p className={cn('flex flex-wrap items-center gap-x-2.5 gap-y-1', className)}>
      <s className="text-body-lg font-semibold text-text-secondary decoration-2">
        <span className="sr-only">Was </span>
        {formatRupees(prize.normalPrice ?? 0)}
      </s>
      <b className="text-heading font-extrabold leading-none text-primary">
        <span className="sr-only">Now </span>
        {free ? 'FREE' : formatRupees(prize.payPrice ?? 0)}
      </b>
      {!free && (
        <span className="rounded-full bg-gold px-2.5 py-1 text-caption font-extrabold leading-none text-gold-foreground">
          {formatRupees(saved)} off
        </span>
      )}
    </p>
  )
}
