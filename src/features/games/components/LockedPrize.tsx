import { motion, useReducedMotion } from 'framer-motion'
import { Gift, LockKeyhole } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { DialogTitle } from '@/components/ui/dialog'

/** A guest won something: it waits here, and opens in this very place after the sign-in. */
export function LockedPrize({
  title,
  shop,
  busy,
  onOpen,
  onAgain,
}: {
  title: string
  shop: string
  /** Signed in: the prize is on its way. */
  busy: boolean
  onOpen: () => void
  onAgain: () => void
}) {
  const reduce = useReducedMotion()
  return (
    <div className="space-y-3 text-center" aria-live="polite">
      <DialogTitle className="text-title font-extrabold">{title}</DialogTitle>
      <motion.div
        initial={reduce ? false : { scale: 0.85, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="flex items-center gap-4 rounded-card border-2 border-dashed border-gold bg-gold-soft px-4 py-4 text-left text-gold-foreground"
      >
        <motion.span
          animate={reduce ? undefined : { rotate: [0, -7, 7, -4, 0] }}
          transition={{ duration: 0.7, repeat: Infinity, repeatDelay: 1.6 }}
          className="relative grid size-16 shrink-0 place-items-center rounded-2xl bg-gold"
        >
          <Gift className="size-9" aria-hidden />
          <span className="absolute -bottom-1.5 -right-1.5 grid size-8 place-items-center rounded-full bg-surface text-foreground shadow-medium">
            <LockKeyhole className="size-4" aria-hidden />
          </span>
        </motion.span>
        <span className="min-w-0">
          <b className="block text-body-lg font-extrabold leading-tight">Your prize is inside</b>
          <span className="block text-caption font-semibold">
            {busy ? 'Opening it for you…' : `From ${shop}. It is kept for you.`}
          </span>
        </span>
      </motion.div>
      <Button fullWidth isLoading={busy} onClick={onOpen}>
        Sign in to see your prize
      </Button>
      <Button variant="outline" size="md" fullWidth onClick={onAgain} disabled={busy}>
        Play again
      </Button>
      <p className="text-small text-text-muted">If you play again, this prize is gone.</p>
    </div>
  )
}
