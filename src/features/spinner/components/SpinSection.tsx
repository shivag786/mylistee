import { useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { Smartphone, Volume2, VolumeX, X } from 'lucide-react'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { MESSAGES } from '@/constants/messages'
import { SignInDialog } from '@/features/auth/components/SignInDialog'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { publicBusinessKeys, useSpin } from '@/features/businesses/hooks/usePublicBusiness'
import type { PublicBusiness, SpinResult, SpinState } from '@/features/businesses/publicTypes'
import { useQueryClient } from '@tanstack/react-query'
import { ApiError } from '@/types/api'
import { cn } from '@/utils/cn'
import { toast } from '@/utils/toast'
import { canBuzz, spinTick, spinWin, toggleSpinFeedback, useSpinFeedback } from '../spinFeedback'
import { prizeColour } from '../wheel'
import { RewardModal } from './RewardModal'
import { SpinnerWheel } from './SpinnerWheel'

const GOLD_BUTTON =
  'inline-flex items-center justify-center rounded-2xl bg-stage-gold font-extrabold text-stage-ink outline-none transition-[transform,box-shadow] focus-visible:ring-2 focus-visible:ring-white active:translate-y-[3px] disabled:opacity-60'

/** The warm light behind the wheel. */
function Glow({ className }: { className: string }) {
  return (
    <span
      aria-hidden
      className={cn('pointer-events-none absolute rounded-full bg-[radial-gradient(circle,var(--stage-glow),transparent_70%)]', className)}
    />
  )
}

/**
 * Spin & win on the shop page: a slim strip whose button is always open. It
 * opens the full wheel for anyone to look at; signing in is asked only to spin.
 */
export function SpinSection({ business, spin }: { business: PublicBusiness; spin: SpinState }) {
  const reduce = useReducedMotion()
  const { isAuthenticated } = useAuth()
  const [open, setOpen] = useState(false)
  const [won, setWon] = useState<SpinResult | null>(null)
  const used = Boolean(spin.alreadySpunToday)
  if (!spin.available) return null

  return (
    <motion.section
      initial={reduce ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      aria-label="Spin & win"
      className="relative flex items-center gap-3 overflow-hidden rounded-card bg-stage p-3 text-white sm:gap-5 sm:px-5"
    >
      <Glow className="-left-16 -top-16 size-64" />
      <SpinnerWheel offers={business.offers} className="w-[5.5rem] shrink-0 sm:w-28" />
      <div className="relative flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <div className="min-w-0">
          <h2 className="text-body-lg font-extrabold leading-tight sm:text-title">
            Spin &amp; <span className="text-stage-gold">win</span>
          </h2>
          <p className="text-small text-stage-muted sm:text-caption">
            {used ? 'Aaj ka spin ho gaya, kal phir aana' : isAuthenticated ? 'Aaj ka 1 free spin baaki hai' : 'Roz 1 free spin'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className={cn(GOLD_BUTTON, 'h-11 w-full px-6 text-caption shadow-[0_3px_0_var(--stage-gold-edge)] active:shadow-none sm:w-auto')}
        >
          {used ? 'Wheel dekho' : 'SPIN NOW'}
        </button>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        {open && (
          <SpinStage
            business={business}
            used={used}
            onWon={(result) => {
              setOpen(false)
              setWon(result)
            }}
          />
        )}
      </Dialog>
      <RewardModal reward={won?.reward ?? null} coinsEarned={won?.coinsEarned} onClose={() => setWon(null)} />
    </motion.section>
  )
}

/** The full wheel: every prize on it, sound and vibration switches, and the spin. */
function SpinStage({ business, used, onWon }: { business: PublicBusiness; used: boolean; onWon: (result: SpinResult) => void }) {
  const { isAuthenticated } = useAuth()
  const queryClient = useQueryClient()
  const spin = useSpin(business.slug)
  const [askSignIn, setAskSignIn] = useState(false)
  const [turning, setTurning] = useState<{ result: SpinResult; index: number } | null>(null)
  // The wheel as it was opened: a refresh mid-spin must not move the prizes.
  const [prizes] = useState(business.offers)
  const busy = spin.isPending || turning !== null
  const sound = useSpinFeedback('sound')
  const buzz = useSpinFeedback('buzz')

  async function handleSpin() {
    if (!isAuthenticated) {
      setAskSignIn(true)
      return
    }
    try {
      const result = await spin.mutateAsync()
      const index = prizes.findIndex((p) => p.id === result.offer.id)
      // A prize the shop added since the page loaded is not on this wheel: just show it.
      if (index < 0) onWon(result)
      else setTurning({ result, index })
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : MESSAGES.errors.generic)
    }
  }

  const iconButton = 'grid size-11 shrink-0 place-items-center rounded-xl border border-white/20 outline-none focus-visible:ring-2 focus-visible:ring-stage-gold'
  // Closing mid-spin would hide the prize the customer just won.
  const keepOpen = (e: Event) => {
    if (busy) e.preventDefault()
  }

  return (
    <DialogContent
      showCloseButton={false}
      onEscapeKeyDown={keepOpen}
      onInteractOutside={keepOpen}
      className="flex max-h-[calc(100dvh-1.5rem)] max-w-[calc(100%-1.5rem)] flex-col gap-4 overflow-y-auto overflow-x-hidden rounded-3xl border-0 bg-stage p-4 text-white sm:max-w-md sm:p-6"
    >
      <Glow className="-inset-x-10 top-10 aspect-square" />
      <div className="relative flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <DialogTitle className="text-title font-extrabold leading-tight">
            Spin &amp; <span className="text-stage-gold">win</span>
          </DialogTitle>
          <DialogDescription className="truncate text-small text-stage-muted">{business.name}</DialogDescription>
        </div>
        <button type="button" onClick={() => toggleSpinFeedback('sound')} aria-pressed={sound} aria-label="Sound" className={cn(iconButton, sound && 'bg-white/15')}>
          {sound ? <Volume2 className="size-5" aria-hidden /> : <VolumeX className="size-5" aria-hidden />}
        </button>
        {canBuzz && (
          <button type="button" onClick={() => toggleSpinFeedback('buzz')} aria-pressed={buzz} aria-label="Vibration" className={cn(iconButton, buzz ? 'bg-white/15' : 'opacity-60')}>
            <Smartphone className="size-5" aria-hidden />
          </button>
        )}
        <DialogClose disabled={busy} aria-label="Close" className={cn(iconButton, 'disabled:opacity-40')}>
          <X className="size-5" aria-hidden />
        </DialogClose>
      </div>

      <SpinnerWheel
        offers={prizes}
        resultIndex={turning?.index}
        onTick={spinTick}
        onRest={() => {
          if (!turning) return
          spinWin()
          onWon(turning.result)
        }}
        className="mx-auto w-full max-w-[min(17.5rem,42dvh)]"
      />

      <div className="relative space-y-3 text-center">
        <button
          type="button"
          onClick={() => void handleSpin()}
          disabled={busy || used}
          className={cn(GOLD_BUTTON, 'h-14 w-full text-body-lg shadow-[0_5px_0_var(--stage-gold-edge)] active:shadow-[0_2px_0_var(--stage-gold-edge)]')}
        >
          {busy ? 'Good luck…' : used ? 'Kal phir aana' : isAuthenticated ? 'SPIN NOW' : 'Login karke spin karo'}
        </button>
        <p className="text-small text-stage-muted">
          {used ? 'Aaj ka spin ho gaya. Kal naya free spin milega.' : 'Roz 1 free spin · inaam aapke Listee wallet mein'}
        </p>
      </div>

      <div className="relative">
        <p className="mb-2 text-small font-bold tracking-wide text-stage-muted">IS WHEEL PAR</p>
        <ul className="flex flex-wrap gap-2">
          {prizes.map((p, i) => (
            <li key={p.id} className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-small font-bold">
              <span className="size-2.5 shrink-0 rounded-full border border-white" style={{ background: prizeColour(i, prizes.length).fill }} aria-hidden />
              {p.title}
            </li>
          ))}
        </ul>
      </div>

      <SignInDialog
        open={askSignIn}
        onOpenChange={setAskSignIn}
        reason={`Sign in to spin at ${business.name}. Your prize is saved in your wallet.`}
        // Today's spin may already be used on this account: ask the server before offering it.
        onSignedIn={() => queryClient.invalidateQueries({ queryKey: publicBusinessKeys.profile(business.slug) })}
      />
    </DialogContent>
  )
}
