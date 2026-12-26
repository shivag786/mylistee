import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { motion, useReducedMotion } from 'framer-motion'
import { CheckCircle2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import type { WonReward } from '@/features/businesses/publicTypes'
import { useWalletRewards } from '../hooks/useWallet'
import { markThanked, notThanked } from '../thanked'

/** While a prize waits, the shop may tick it off any moment: the customer is standing there. */
const LOOK_EVERY_MS = 10_000

/** "You have claimed your offer. Thank you!", once for each prize, soon after the shop ticks it off. */
export function ClaimedThanks() {
  const qc = useQueryClient()
  const reduce = useReducedMotion()
  const waiting = (useWalletRewards('active').data?.length ?? 0) > 0
  const { data: used } = useWalletRewards('redeemed', waiting ? LOOK_EVERY_MS : false)
  const [thanks, setThanks] = useState<WonReward | null>(null)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const fresh = notThanked(used ?? [])
    if (fresh.length === 0) return
    markThanked(fresh.map((r) => r.id))
    setThanks(fresh[0])
    setOpen(true)
    // It leaves "Available", and the numbers change.
    void qc.invalidateQueries({ queryKey: ['wallet'] })
  }, [used, qc])

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-sm justify-items-center text-center">
        <motion.span
          initial={reduce ? false : { scale: 0, rotate: -30 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: 'spring', stiffness: 260, damping: 16 }}
          className="grid size-20 place-items-center rounded-full bg-success-soft text-success"
        >
          <CheckCircle2 className="size-11" aria-hidden />
        </motion.span>
        <DialogTitle className="text-title font-extrabold">Offer claimed. Thank you!</DialogTitle>
        <DialogDescription className="break-words text-body">
          You have claimed <b className="text-foreground">{thanks?.title}</b>
          {thanks?.business.name && ` at ${thanks.business.name}`}.
        </DialogDescription>
        <Button fullWidth size="md" onClick={() => setOpen(false)}>
          Done
        </Button>
      </DialogContent>
    </Dialog>
  )
}
