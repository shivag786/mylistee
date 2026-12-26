import { useState } from 'react'
import { motion } from 'framer-motion'
import { Check, Coins } from 'lucide-react'
import { REWARDS_NAME } from '@/constants/rewardsName'
import { Spinner } from '@/components/feedback/Spinner'
import { Button } from '@/components/ui/button'
import { DialogTitle } from '@/components/ui/dialog'
import { PrizeTicket } from '@/features/wallet/components/PrizeTicket'
import { saveTitle } from '@/features/wallet/prizeSaving'
import { coinsToRupees, formatRupees, useCoinValue } from '@/features/wallet/coinMoney'
import { cn } from '@/utils/cn'
import type { GameClaim, GamePrizeChoice, GameResult, ShopGame } from '../types'

/** After the tower: choose a prize, take the coins, or try again. */
export function GameResultPanel({
  shop,
  game,
  next,
  layers,
  result,
  failed,
  claimed,
  busy,
  onRetry,
  onAgain,
  onNext,
  onTake,
  onWallet,
}: {
  shop: string
  game: ShopGame
  /** The level after this one, when it is running. */
  next: ShopGame | null
  layers: number
  /** null while the server is asked. */
  result: GameResult | null
  failed: boolean
  claimed: GameClaim | null
  busy: boolean
  onRetry: () => void
  onAgain: () => void
  onNext: () => void
  onTake: (prize: GamePrizeChoice | null) => void
  onWallet: () => void
}) {
  const coinValue = useCoinValue()
  const [picked, setPicked] = useState<string | null>(null)
  const worth = (coins: number) => formatRupees(coinsToRupees(coins, coinValue))
  const more = (n: number) => (n > 1 ? `${n} more layers` : '1 more layer')
  const text = 'text-caption text-text-secondary'
  const nextButton = next && (
    <Button fullWidth onClick={onNext}>
      Level {next.level}: {next.name}
    </Button>
  )

  if (failed)
    return (
      <div className="space-y-3 text-center">
        <DialogTitle className="text-title font-extrabold">No internet</DialogTitle>
        <p className={text}>Your game is safe. Check again when you are back online.</p>
        <Button fullWidth isLoading={busy} onClick={onRetry}>
          Check again
        </Button>
        <Button variant="outline" size="md" fullWidth onClick={onAgain}>
          Play again
        </Button>
      </div>
    )
  if (!result)
    return (
      <div className="py-4 text-center" aria-live="polite">
        <DialogTitle className="text-title font-extrabold">Wait, counting…</DialogTitle>
      </div>
    )

  if (claimed) {
    const { reward, coinsEarned } = claimed
    return (
      <div className="space-y-3 text-center" aria-live="polite">
        <DialogTitle className="text-title font-extrabold">
          {reward
            ? saveTitle(reward, 'You won!')
            : coinsEarned > 0
              ? `${coinsEarned} coins are yours!`
              : 'You already took today’s coins'}
        </DialogTitle>
        {reward ? (
          <motion.div initial={{ scale: 0.85, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
            <PrizeTicket prize={reward} className="border-2 border-dashed border-gold" />
          </motion.div>
        ) : (
          <p className={text}>
            {coinsEarned > 0
              ? `${worth(coinsEarned)} off your bill at ${shop}.`
              : 'Coins come once a day. Keep playing to win a prize.'}
          </p>
        )}
        {claimed.whatsapp && (
          <p className="text-small text-text-muted">{shop} will remind you about it on WhatsApp.</p>
        )}
        {reward && nextButton}
        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" size="md" onClick={onAgain}>
            Play again
          </Button>
          <Button variant="outline" size="md" onClick={onWallet}>
            See {REWARDS_NAME}
          </Button>
        </div>
      </div>
    )
  }

  const choices = (
    <ul className="space-y-2">
      {result.prizes.map((p, i) => (
        <motion.li
          key={p.id}
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: i * 0.08 }}
        >
          <button
            type="button"
            disabled={busy || p.held}
            onClick={() => {
              setPicked(p.id)
              onTake(p)
            }}
            className={cn(
              'flex min-h-16 w-full items-center gap-3 rounded-card border-2 border-gold bg-gold-soft px-4 py-2.5 text-left text-gold-foreground outline-none transition-transform focus-visible:ring-2 focus-visible:ring-primary active:scale-[0.98]',
              p.held && 'border-border bg-surface-muted opacity-70',
            )}
          >
            <span className="min-w-0 flex-1">
              <span className="block break-words text-body font-bold leading-tight">{p.name}</span>
              {p.held && (
                <span className="flex items-center gap-1 text-small font-semibold">
                  <Check className="size-4" aria-hidden /> In {REWARDS_NAME}
                </span>
              )}
            </span>
            {busy && picked === p.id && <Spinner size={20} label={`Adding to ${REWARDS_NAME}`} />}
            <span className="shrink-0 text-right">
              <s className="block text-small opacity-70">{formatRupees(p.normalPrice)}</s>
              <b className="block text-title font-extrabold leading-none">
                {formatRupees(p.price)}
              </b>
            </span>
          </button>
        </motion.li>
      ))}
    </ul>
  )

  if (result.won) {
    const allHeld = result.prizes.every((p) => p.held)
    return (
      <div className="space-y-3" aria-live="polite">
        <div className="text-center">
          <DialogTitle className="text-title font-extrabold">{game.name} complete!</DialogTitle>
          <p className={text}>
            {result.prizes.length === 0
              ? 'The prizes have run out for now. Come back in a while.'
              : allHeld
                ? `You already have this prize in ${REWARDS_NAME}. Use it, then win a new one.`
                : result.prizes.length > 1
                  ? `From ${shop}. Choose one:`
                  : `From ${shop}, for you:`}
          </p>
        </div>
        {choices}
        {(allHeld || result.prizes.length === 0) && nextButton}
        <Button variant="outline" size="md" fullWidth onClick={onAgain} disabled={busy}>
          Play again
        </Button>
      </div>
    )
  }

  if (result.prizes.length > 0) {
    const held = result.prizes.every((p) => p.held)
    return (
      <div className="space-y-3" aria-live="polite">
        <div className="text-center">
          <DialogTitle className="text-title font-extrabold">
            {held ? 'So close!' : 'You still win a prize!'}
          </DialogTitle>
          <p className={text}>
            {held
              ? `You already have this prize in ${REWARDS_NAME}. Only ${more(game.goal - layers)} to a bigger one.`
              : `Tap to take it. Only ${more(game.goal - layers)} to a bigger one.`}
          </p>
        </div>
        {choices}
        <Button variant="outline" size="md" fullWidth onClick={onAgain} disabled={busy}>
          Play again
        </Button>
      </div>
    )
  }

  const flag = game.safe.find((s) => s.at > layers && (s.coins > 0 || s.prize))
  return (
    <div className="space-y-3 text-center" aria-live="polite">
      <DialogTitle className="text-title font-extrabold">
        {result.coins > 0
          ? `You still get ${result.coins} coins!`
          : layers > 0
            ? 'Oh no, the tower fell!'
            : 'Oops, it all slipped!'}
      </DialogTitle>
      <p className={text}>
        {result.coins > 0
          ? `Only ${more(game.goal - layers)} to the prize.`
          : flag
            ? `Only ${more(flag.at - layers)} to ${flag.prize ? 'your first prize' : `${flag.coins} sure coins`}.`
            : `Only ${more(game.goal - layers)} to the prize.`}
      </p>
      <Button fullWidth onClick={onAgain} disabled={busy}>
        Play again
      </Button>
      {result.coins > 0 && (
        <Button
          variant="outline"
          size="md"
          fullWidth
          isLoading={busy}
          leftIcon={<Coins className="size-4" />}
          onClick={() => onTake(null)}
        >
          Take {result.coins} coins
        </Button>
      )}
    </div>
  )
}
