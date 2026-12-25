import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Gift, PartyPopper } from 'lucide-react'
import { REWARDS_NAME } from '@/constants/rewardsName'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { VisuallyHidden } from '@/components/a11y/VisuallyHidden'
import { CoinBurst } from '@/features/wallet/components/CoinBurst'
import { ListeeCoin } from '@/features/wallet/components/ListeeCoin'
import { coinsToRupees, formatRupees, useCoinValue } from '@/features/wallet/coinMoney'
import { Confetti } from '@/components/motion/Confetti'
import { ROUTES } from '@/constants/routes'
import type { WonReward } from '@/features/businesses/publicTypes'

interface RewardModalProps {
  reward: WonReward | null
  coinsEarned?: number
  onClose: () => void
}

/** Celebratory reward reveal after a spin (document/phase/06 §Reward Popup). */
export function RewardModal({ reward, coinsEarned = 0, onClose }: RewardModalProps) {
  const navigate = useNavigate()
  const open = reward !== null
  const coinValue = useCoinValue()

  return (
    <>
    {open && <Confetti count={90} />}
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-sm overflow-hidden text-center">
        <VisuallyHidden>
          <DialogTitle>You won a reward</DialogTitle>
        </VisuallyHidden>

        {reward && (
          <div className="flex flex-col items-center gap-4 py-2">
            <div className="relative grid size-20 place-items-center">
              <CoinBurst show={coinsEarned > 0} size={112} />
              <motion.div
                initial={{ scale: 0, rotate: -20 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: 'spring', stiffness: 260, damping: 14 }}
                className="grid size-20 place-items-center rounded-full bg-gold text-gold-foreground shadow-[0_6px_20px_rgba(132,204,22,0.45)]"
              >
                <Gift className="size-10" aria-hidden />
              </motion.div>
            </div>

            <div className="space-y-1">
              <p className="flex items-center justify-center gap-2 text-caption font-medium uppercase tracking-wide text-primary">
                <PartyPopper className="size-4" aria-hidden /> You won
              </p>
              <h2 className="text-title font-bold text-foreground">
                {reward.rewardValue || reward.title}
              </h2>
              {reward.rewardValue && reward.title !== reward.rewardValue && (
                <p className="text-body text-text-secondary">{reward.title}</p>
              )}
              {coinsEarned > 0 && (
                <motion.p
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.4 }}
                  className="mx-auto mt-2 flex w-fit items-center gap-2 rounded-full bg-gold py-1 pl-1 pr-3 font-heading font-bold text-gold-foreground"
                >
                  <ListeeCoin size={26} shine />
                  +{formatRupees(coinsToRupees(coinsEarned, coinValue))} added to your wallet
                </motion.p>
              )}
            </div>

            <div className="w-full rounded-2xl border border-dashed border-border-strong bg-surface-muted px-4 py-3">
              <p className="text-small text-text-muted">Show this PIN to redeem</p>
              <p className="text-subtitle font-bold tracking-[0.3em] text-foreground">{reward.code}</p>
            </div>

            <div className="flex w-full flex-col gap-2">
              <Button fullWidth onClick={() => navigate(ROUTES.wallet)}>
                View in {REWARDS_NAME}
              </Button>
              <Button fullWidth variant="ghost" onClick={onClose}>
                Keep exploring
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
    </>
  )
}
