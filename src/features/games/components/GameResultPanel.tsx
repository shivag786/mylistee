import { useState } from 'react'
import { motion } from 'framer-motion'
import { Check, Coins } from 'lucide-react'
import { REWARDS_NAME } from '@/constants/rewardsName'
import { Spinner } from '@/components/feedback/Spinner'
import { Button } from '@/components/ui/button'
import { DialogTitle } from '@/components/ui/dialog'
import { tillText } from '@/features/spinner/spinBox'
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
  const text = 'text-caption text-text-secondary'
  const nextButton = next && (
    <Button fullWidth onClick={onNext}>
      Level {next.level}: {next.name}
    </Button>
  )

  if (failed)
    return (
      <div className="space-y-3 text-center">
        <DialogTitle className="text-title font-extrabold">Net ruk gaya</DialogTitle>
        <p className={text}>Aapka khel gaya nahi hai. Net aate hi phir dekho.</p>
        <Button fullWidth isLoading={busy} onClick={onRetry}>
          Phir dekho
        </Button>
        <Button variant="outline" size="md" fullWidth onClick={onAgain}>
          Phir se khelo
        </Button>
      </div>
    )
  if (!result)
    return (
      <div className="py-4 text-center" aria-live="polite">
        <DialogTitle className="text-title font-extrabold">Ruko, gin rahe hain…</DialogTitle>
      </div>
    )

  if (claimed) {
    const { reward, coinsEarned } = claimed
    return (
      <div className="space-y-3 text-center" aria-live="polite">
        <DialogTitle className="text-title font-extrabold">
          {reward
            ? `Mubarak ho! ${REWARDS_NAME} mein aa gaya`
            : coinsEarned > 0
              ? `${coinsEarned} coins aapke!`
              : 'Aaj ke coins aap le chuke'}
        </DialogTitle>
        {reward ? (
          <motion.div
            initial={{ scale: 0.85, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="rounded-card border-2 border-dashed border-success bg-success-soft px-4 py-3"
          >
            <p className="text-body-lg font-extrabold text-foreground">{reward.title}</p>
            <p className="text-caption text-text-secondary">
              Counter par PIN dikhao:{' '}
              <b className="whitespace-nowrap text-body-lg tracking-widest text-foreground">
                {reward.code}
              </b>
            </p>
            <p className="text-small font-semibold text-text-secondary">
              {tillText(reward.expiresAt)}
            </p>
          </motion.div>
        ) : (
          <p className={text}>
            {coinsEarned > 0
              ? `${shop} ke bill par ${worth(coinsEarned)} kam.`
              : 'Coins roz ek baar milte hain. Inaam jeetna ho to khelte raho.'}
          </p>
        )}
        {claimed.whatsapp && (
          <p className="text-small text-text-muted">Inaam ki yaad {shop} WhatsApp par bhejega.</p>
        )}
        {reward && nextButton}
        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" size="md" onClick={onAgain}>
            Phir se khelo
          </Button>
          <Button variant="outline" size="md" onClick={onWallet}>
            {REWARDS_NAME} dekho
          </Button>
        </div>
      </div>
    )
  }

  if (result.won) {
    const allHeld = result.prizes.every((p) => p.held)
    return (
      <div className="space-y-3" aria-live="polite">
        <div className="text-center">
          <DialogTitle className="text-title font-extrabold">{game.name} poora!</DialogTitle>
          <p className={text}>
            {result.prizes.length === 0
              ? 'Inaam abhi khatam ho gaye. Thodi der mein phir aana.'
              : allHeld
                ? `Yeh inaam pehle se aapke ${REWARDS_NAME} mein hai. Use karo, phir naya jeeto.`
                : result.prizes.length > 1
                  ? `${shop} ki taraf se. Koi ek chuno:`
                  : `${shop} ki taraf se aapke liye:`}
          </p>
        </div>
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
                  <span className="line-clamp-2 text-body font-bold leading-tight">{p.name}</span>
                  {p.held && (
                    <span className="flex items-center gap-1 text-small font-semibold">
                      <Check className="size-4" aria-hidden /> {REWARDS_NAME} mein hai
                    </span>
                  )}
                </span>
                {busy && picked === p.id && <Spinner size={20} label={`${REWARDS_NAME} mein ja raha hai`} />}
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
        {(allHeld || result.prizes.length === 0) && nextButton}
        <Button variant="outline" size="md" fullWidth onClick={onAgain} disabled={busy}>
          Phir se khelo
        </Button>
      </div>
    )
  }

  const flag = game.safe.find((s) => s.at > layers && s.coins > 0)
  return (
    <div className="space-y-3 text-center" aria-live="polite">
      <DialogTitle className="text-title font-extrabold">
        {result.coins > 0
          ? `Haarkar bhi ${result.coins} coins!`
          : layers > 0
            ? 'Oho, tower gir gaya!'
            : 'Arre, sab phisal gaya!'}
      </DialogTitle>
      <p className={text}>
        {result.coins > 0
          ? `Inaam ke liye bas ${Math.max(1, game.goal - layers)} layer aur the.`
          : flag
            ? `Bas ${flag.at - layers} layer aur, phir ${flag.coins} coins pakke ho jaate.`
            : `Inaam ke liye bas ${Math.max(1, game.goal - layers)} layer aur the.`}
      </p>
      <Button fullWidth onClick={onAgain} disabled={busy}>
        Phir se khelo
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
          {result.coins} coins wallet mein lo
        </Button>
      )}
    </div>
  )
}
