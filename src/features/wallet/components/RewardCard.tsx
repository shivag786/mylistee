import { Link } from 'react-router-dom'
import { CheckCircle2, Store } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Countdown } from '@/components/feedback/Countdown'
import { ROUTES } from '@/constants/routes'
import type { WonReward } from '@/features/businesses/publicTypes'
import { useTimeLeft } from '@/hooks/useTimeLeft'
import { cn } from '@/utils/cn'
import { formatDate } from '@/utils/format'
import { momentText } from '@/utils/timeLeft'
import { formatRupees } from '../coinMoney'
import { prizeWords, savedOn } from '../prizeSaving'
import { PrizeValue } from './PrizeValue'

/** Where an ended prize can be won again. */
const AGAIN: Record<NonNullable<WonReward['source']>, string> = {
  spin: 'Spin again',
  game: 'Play again',
  other: 'See the shop',
}

/** One prize in Rewards: what it saves and the clock it runs on, or that it was missed. */
export function RewardCard({ reward }: { reward: WonReward }) {
  const left = useTimeLeft(reward.status === 'active' ? reward.expiresAt : null)
  const missed = reward.status === 'expired' || Boolean(left?.over)
  const active = reward.status === 'active' && !missed
  const saved = savedOn(reward)
  const name = prizeWords(reward)

  const heading =
    saved === null
      ? missed
        ? `Missed: ${name}`
        : name
      : missed
        ? `Missed ${formatRupees(saved)}`
        : reward.status === 'redeemed'
          ? `You saved ${formatRupees(saved)}`
          : left?.hurry
            ? `Hurry! ${formatRupees(saved)} going`
            : `Save ${formatRupees(saved)}`

  return (
    <Card
      padding="none"
      className={cn(
        'overflow-hidden',
        missed && 'bg-surface-muted shadow-none',
        left?.hurry && 'ring-2 ring-gold',
      )}
    >
      <div className="flex gap-3 p-4">
        <div
          className={cn(
            'grid size-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-surface-muted text-text-secondary',
            missed && 'opacity-60 grayscale',
          )}
        >
          {reward.business.logoUrl ? (
            <img src={reward.business.logoUrl} alt="" loading="lazy" className="size-full object-cover" />
          ) : (
            <Store className="size-5" aria-hidden />
          )}
        </div>
        <div className="min-w-0 flex-1 space-y-1.5">
          <div>
            <p
              className={cn(
                'break-words text-body-lg font-extrabold leading-tight',
                missed ? 'text-text-secondary' : 'text-foreground',
              )}
            >
              {heading}
            </p>
            <p className="break-words text-caption text-text-secondary">
              {(saved !== null || name !== reward.title) && `${reward.title} · `}
              {reward.business.name}
            </p>
          </div>
          {active && <PrizeValue prize={reward} />}
          {active && <Countdown endsAt={reward.expiresAt} startedAt={reward.wonAt} />}
          {reward.status === 'redeemed' && reward.redeemedAt && (
            <p className="flex items-start gap-1 text-small font-semibold text-success">
              <CheckCircle2 className="mt-0.5 size-3.5 shrink-0" aria-hidden /> You claimed this offer on {formatDate(reward.redeemedAt)}. Thank you!
            </p>
          )}
          {missed && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-caption text-text-secondary">
                {saved !== null && (
                  <b className="block text-body text-foreground">
                    Now {formatRupees(reward.normalPrice ?? 0)}
                  </b>
                )}
                {reward.expiresAt && `Ended ${momentText(reward.expiresAt)}`}
              </p>
              {reward.business.slug && (
                <Link
                  to={ROUTES.businessProfile(reward.business.slug)}
                  className="grid min-h-11 place-items-center rounded-button bg-primary px-4 text-caption font-bold text-primary-foreground outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                >
                  {AGAIN[reward.source ?? 'other']}
                </Link>
              )}
            </div>
          )}
        </div>
      </div>

      {active && (
        <div className="flex items-center justify-between border-t border-dashed border-border px-4 py-2.5">
          <span className="text-small text-text-secondary">PIN for the counter</span>
          <span className="font-mono text-body-lg font-bold tracking-[0.3em] text-foreground">
            {reward.code}
          </span>
        </div>
      )}
    </Card>
  )
}
