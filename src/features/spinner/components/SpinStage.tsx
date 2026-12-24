import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useQueryClient } from '@tanstack/react-query'
import { Smartphone, Volume2, VolumeX, X } from 'lucide-react'
import { DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { MESSAGES } from '@/constants/messages'
import { ROUTES } from '@/constants/routes'
import { SignInDialog } from '@/features/auth/components/SignInDialog'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { publicBusinessKeys, useOpenBox, useSpinDraw } from '@/features/businesses/hooks/usePublicBusiness'
import type { PublicBusiness, SpinDraw, SpinResult } from '@/features/businesses/publicTypes'
import { PLAY_STORE, isIos } from '@/features/pwa/appLinks'
import { coinsToRupees, formatRupees, useCoinValue } from '@/features/wallet/coinMoney'
import { useAppConfig } from '@/hooks/useAppConfig'
import { ApiError } from '@/types/api'
import { cn } from '@/utils/cn'
import { toast } from '@/utils/toast'
import { spinBox, tillText } from '../spinBox'
import { canBuzz, spinTick, spinWin, toggleSpinFeedback, useSpinFeedback } from '../spinFeedback'
import { boxSlices, sliceFor } from '../wheel'
import { SpinnerWheel } from './SpinnerWheel'
import { loadChest } from '../chest/loadChest'
import { TreasureChest } from './TreasureChest'

export const GOLD_BUTTON =
  'inline-flex items-center justify-center rounded-2xl bg-stage-gold font-extrabold text-stage-ink outline-none transition-[transform,box-shadow] focus-visible:ring-2 focus-visible:ring-white active:translate-y-[3px] disabled:opacity-60'
const BIG_BUTTON = cn(GOLD_BUTTON, 'h-14 w-full px-4 text-body-lg shadow-[0_5px_0_var(--stage-gold-edge)] active:shadow-[0_2px_0_var(--stage-gold-edge)]')

/** The warm light behind the wheel. */
export function Glow({ className }: { className: string }) {
  return (
    <span
      aria-hidden
      className={cn('pointer-events-none absolute rounded-full bg-[radial-gradient(circle,var(--stage-glow),transparent_70%)]', className)}
    />
  )
}

/** The dialog is on screen before the wheel starts by itself. */
const START_MS = 350

/** wheel → (again → wheel) → box, locked → opening → won */
type Step = 'wheel' | 'again' | 'box' | 'opening' | 'won'

const reasonOf = (err: unknown) => (err instanceof ApiError ? err.reason : MESSAGES.errors.generic)

/**
 * The whole game in one dialog. Anyone turns the wheel; it stops on "1 more
 * spin" or on a locked treasure box. Signing in turns the key, and what was
 * won rises out of the box. What may be inside is never told before that.
 */
export function SpinStage({ business, used, spinNow, onClose }: { business: PublicBusiness; used: boolean; spinNow: boolean; onClose: () => void }) {
  const reduce = useReducedMotion()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { isAuthenticated } = useAuth()
  const { data: config } = useAppConfig()
  const coinValue = useCoinValue()
  const draw = useSpinDraw(business.slug)
  const openBox = useOpenBox(business.slug)
  const slices = useMemo(boxSlices, [])
  const [token, setToken] = useState<string | null>(() => (used ? null : spinBox.get(business.slug)))
  const [step, setStep] = useState<Step>(token ? 'box' : 'wheel')
  const [turning, setTurning] = useState<{ draw: SpinDraw; index: number } | null>(null)
  const [won, setWon] = useState<SpinResult | null>(null)
  const [askSignIn, setAskSignIn] = useState(false)
  // This spin was still free when the dialog opened; winning it here must not grey out the end.
  const [spent, setSpent] = useState(used)
  // Opened by a tap on "SPIN NOW": that tap is the spin.
  const [starting, setStarting] = useState(spinNow && !used && !token)
  const sound = useSpinFeedback('sound')
  const buzz = useSpinFeedback('buzz')
  const busy = starting || draw.isPending || turning !== null || openBox.isPending || step === 'opening'

  // The chest is fetched while the wheel is being looked at.
  useEffect(() => {
    if (!spent) void loadChest().catch(() => undefined)
  }, [spent])

  async function handleSpin() {
    try {
      const result = await draw.mutateAsync(token)
      setToken(result.token)
      setTurning({ draw: result, index: sliceFor(result.result) })
    } catch (err) {
      toast.error(reasonOf(err))
      void queryClient.invalidateQueries({ queryKey: publicBusinessKeys.profile(business.slug) })
    }
  }

  const spin = useRef(handleSpin)
  useEffect(() => {
    spin.current = handleSpin
  })
  useEffect(() => {
    if (!starting) return
    const t = window.setTimeout(() => {
      setStarting(false)
      void spin.current()
    }, START_MS)
    return () => window.clearTimeout(t)
  }, [starting])

  function handleRest() {
    if (!turning) return
    setTurning(null)
    spinWin()
    if (turning.draw.result === 'box') spinBox.save(business.slug, turning.draw.token)
    setStep(turning.draw.result)
  }

  /** The box itself, or the button under it. */
  function handleBox() {
    if (isAuthenticated) void handleOpen()
    else setAskSignIn(true)
  }

  // One box, one ask: signing in can report back more than once.
  const asking = useRef(false)
  async function handleOpen() {
    if (!token || asking.current) return
    asking.current = true
    try {
      const result = await openBox.mutateAsync(token)
      spinBox.clear(business.slug)
      setWon(result)
      setStep('opening')
    } catch (err) {
      toast.error(reasonOf(err))
      // Refused (spun already today, or the box is too old): it can not be opened later either.
      if (err instanceof ApiError && err.status === 422) {
        spinBox.clear(business.slug)
        if (err.errors?.spin) setSpent(true)
        setToken(null)
        setStep('wheel')
      }
    } finally {
      asking.current = false
    }
  }

  const reward = won?.reward ?? null
  const coinsWon = won && !reward ? won.coinsEarned : 0
  // No iPhone app yet: there the coins are in the wallet on the website.
  const getApp = coinsWon > 0 && !isIos()

  const [title, line] = {
    wheel: spent
      ? ['Kal phir ek box!', 'Aaj ka spin ho gaya. Kal naya free spin milega.']
      : busy
        ? ['Kya niklega?', 'Wheel ruka to pata chalega']
        : ['Ghumao aur jeeto', isAuthenticated ? 'Aaj ka 1 free spin' : 'Aaj ka 1 free spin, bina login'],
    again: busy ? ['Kya niklega?', 'Ek aur mauka'] : ['1 aur spin mil gaya!', 'Turant dobara ghumao'],
    box: ['Inaam box mein hai!', isAuthenticated ? 'Taala kholo aur dekho kya mila' : 'Login karo, taala khul jayega'],
    opening: ['Taala khul raha hai…', business.name],
    won: ['Mubarak ho!', reward ? 'Aapke Listee wallet mein aa gaya' : 'Aapne jeeta'],
  }[step]

  const iconButton = 'grid size-11 shrink-0 place-items-center rounded-xl border border-white/20 outline-none focus-visible:ring-2 focus-visible:ring-stage-gold'
  // Closing mid-spin would hide what the customer just won.
  const keepOpen = (e: Event) => {
    if (busy) e.preventDefault()
  }
  const boxed = step === 'box' || step === 'opening' || step === 'won'

  return (
    <DialogContent
      showCloseButton={false}
      onEscapeKeyDown={keepOpen}
      onInteractOutside={keepOpen}
      className="flex max-h-[calc(100dvh-1.5rem)] max-w-[calc(100%-1.5rem)] flex-col gap-3 overflow-y-auto overflow-x-hidden rounded-3xl border-0 bg-stage p-4 text-white sm:max-w-md sm:p-6"
    >
      <Glow className="-inset-x-10 top-10 aspect-square" />
      <div className="relative z-10 flex items-center gap-2">
        <p className="min-w-0 flex-1 truncate text-caption font-bold text-stage-muted">{business.name}</p>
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

      <div className="relative z-10 text-center" aria-live="polite">
        <DialogTitle className="text-title font-extrabold leading-tight">{title}</DialogTitle>
        <DialogDescription className="text-caption text-stage-muted">{line}</DialogDescription>
      </div>

      {/* The same height all through, so the button never jumps. */}
      <div className="relative -mx-4 h-[min(24rem,50dvh)] shrink-0 sm:-mx-6">
        <AnimatePresence>
          {!boxed && (
            <motion.div
              key="wheel"
              exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.5 }}
              transition={{ duration: 0.3 }}
              onClick={() => !busy && !spent && void handleSpin()}
              className={cn('absolute inset-0 grid place-items-center', !busy && !spent && 'cursor-pointer')}
            >
              <SpinnerWheel
                slices={slices}
                label="gifts and extra spins"
                resultIndex={turning?.index ?? null}
                onTick={spinTick}
                onRest={handleRest}
                className="w-[min(20rem,82%,46dvh)]"
              />
            </motion.div>
          )}
        </AnimatePresence>
        {boxed && (
          <TreasureChest
            opening={step !== 'box'}
            onPrize={() => {
              spinWin()
              setStep('won')
            }}
            className="size-full [mask-image:linear-gradient(transparent,#000_12%,#000_90%,transparent)]"
          />
        )}
        {step === 'box' && (
          <button type="button" onClick={handleBox} disabled={busy} tabIndex={-1} aria-hidden className="absolute inset-0 cursor-pointer" />
        )}
        <AnimatePresence>
          {step === 'won' && won && (
            <motion.div
              initial={reduce ? { opacity: 0 } : { opacity: 0, y: 190, scale: 0.2 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ type: 'spring', stiffness: 170, damping: 15 }}
              className="absolute inset-x-0 top-0 z-10 mx-auto w-[min(18rem,84%)] rounded-2xl bg-[#fffaf0] px-4 pb-3 pt-3 text-center text-stage-ink shadow-2xl"
            >
              <p className="text-small font-bold opacity-70">{reward ? `${business.name} ki taraf se` : 'Listee bonus'}</p>
              <p className="line-clamp-2 break-words text-title font-extrabold leading-tight text-[#c0202e]">{reward ? reward.rewardValue || reward.title : `${coinsWon} coins`}</p>
              <p className="line-clamp-2 text-caption font-bold">
                {reward ? reward.rewardValue && reward.rewardValue.toLowerCase() !== reward.title.toLowerCase() && reward.title : `${business.name} ke bill par ${formatRupees(coinsToRupees(coinsWon, coinValue))} bachao`}
              </p>
              <div className="mt-2 border-t-2 border-dashed border-stage-ink/20 pt-2 text-small font-semibold">
                {reward ? (
                  <>
                    Counter par PIN dikhao: <b className="whitespace-nowrap text-body font-extrabold tracking-widest">{reward.code}</b>
                    {tillText(reward.expiresAt) && <span className="block">{tillText(reward.expiresAt)}</span>}
                  </>
                ) : getApp ? (
                  'Listee app mein isi account se login karo, coins wallet mein dikhenge'
                ) : (
                  'Coins aapke Listee wallet mein hain'
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="relative z-10 space-y-3 text-center">
        {(step === 'wheel' || step === 'again') && (
          <>
            <button type="button" onClick={() => void handleSpin()} disabled={busy || spent} className={BIG_BUTTON}>
              {busy ? 'Good luck…' : spent ? 'Kal phir aana' : step === 'again' ? 'DOBARA GHUMAO' : 'SPIN NOW'}
            </button>
            <p className="line-clamp-2 text-caption text-stage-muted">Inaam {business.name} ki taraf se</p>
          </>
        )}
        {(step === 'box' || step === 'opening') && (
          <button type="button" onClick={handleBox} disabled={busy} className={BIG_BUTTON}>
            {busy ? 'Ruko…' : isAuthenticated ? 'BOX KHOLO' : 'LOGIN KARKE BOX KHOLO'}
          </button>
        )}
        {step === 'won' && (
          <>
            {getApp ? (
              <a href={config?.apps?.customerPlayStore || PLAY_STORE} target="_blank" rel="noopener" className={BIG_BUTTON}>
                App download karo
              </a>
            ) : (
              <button type="button" onClick={() => navigate(ROUTES.wallet)} className={BIG_BUTTON}>
                Wallet mein dekho
              </button>
            )}
            <button type="button" onClick={onClose} className="min-h-11 w-full rounded-xl text-caption font-bold text-stage-muted outline-none focus-visible:ring-2 focus-visible:ring-stage-gold">
              Menu dekho
            </button>
          </>
        )}
      </div>

      <SignInDialog
        open={askSignIn}
        onOpenChange={setAskSignIn}
        reason={`Sign in to open your box from ${business.name}. The prize is kept for you.`}
        onSignedIn={handleOpen}
      />
    </DialogContent>
  )
}
