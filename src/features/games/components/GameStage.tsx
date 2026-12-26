import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import { useQueryClient } from '@tanstack/react-query'
import { Coins, Gift, Volume2, VolumeX, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { MESSAGES } from '@/constants/messages'
import { ROUTES } from '@/constants/routes'
import { SignInDialog } from '@/features/auth/components/SignInDialog'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { publicBusinessKeys } from '@/features/businesses/hooks/usePublicBusiness'
import { toggleSpinFeedback, useSpinFeedback } from '@/features/spinner/spinFeedback'
import { formatRupees } from '@/features/wallet/coinMoney'
import { ApiError } from '@/types/api'
import { armBeep } from '@/utils/beep'
import { toast } from '@/utils/toast'
import type { TowerGame } from '../engine/towerGame'
import { LIVES, LOOKS } from '../engine/levels'
import { GAME_WORDS, loadGame } from '../gameLooks'
import { gameService } from '../gameService'
import { gameStore } from '../gameStore'
import type { GameClaim, GamePrizeChoice, GameResult, SafePoint, ShopGame } from '../types'
import { GameHud } from './GameHud'
import { GameResultPanel } from './GameResultPanel'

type Step = 'intro' | 'play' | 'candles' | 'result'

const reasonOf = (err: unknown) => (err instanceof ApiError ? err.reason : MESSAGES.errors.generic)

/**
 * One game over the whole screen. Anyone plays, as often as they like; what a
 * guest won is locked, and the sign-in opens it in the same place. The server
 * decides what a play earned.
 */
export function GameStage({
  slug,
  shop,
  game,
  next,
  waiting,
  onNext,
}: {
  slug: string
  shop: string
  game: ShopGame
  next: ShopGame | null
  /** A win from before the sign-in left the page. */
  waiting: string | null
  onNext: () => void
}) {
  const reduce = useReducedMotion() ?? false
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { isAuthenticated } = useAuth()
  const sound = useSpinFeedback('sound')
  const canvas = useRef<HTMLCanvasElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const meter = useRef<HTMLDivElement>(null)
  const meterText = useRef<HTMLSpanElement>(null)
  const tower = useRef<TowerGame | null>(null)
  /** The key of this play, asked for while the first layer swings. */
  const token = useRef<Promise<string> | null>(waiting ? Promise.resolve(waiting) : null)
  const [ready, setReady] = useState(false)
  const [step, setStep] = useState<Step>(waiting ? 'result' : 'intro')
  const [hud, setHud] = useState({ layers: 0, lives: LIVES })
  const [banner, setBanner] = useState<SafePoint | null>(null)
  const [result, setResult] = useState<GameResult | null>(null)
  const [failed, setFailed] = useState(false)
  const [claimed, setClaimed] = useState<GameClaim | null>(null)
  const [busy, setBusy] = useState(false)
  const [askSignIn, setAskSignIn] = useState(false)
  const wanted = useRef<GamePrizeChoice | null>(null)
  /** Answers of an earlier play must not land in this one. */
  const round = useRef(0)

  /** `opening`: the customer has just signed in for this prize, so it is given at once. */
  async function ask(layers: number, opening = false) {
    const mine = round.current
    setFailed(false)
    setBusy(true)
    try {
      const key = await token.current!
      const answer = await gameService.finish(key, layers)
      if (mine !== round.current) return
      if (answer.won) gameStore.setDone(slug, game.game)
      if (answer.locked || answer.prizes.length > 0 || answer.coins > 0) gameStore.wait(slug, game.game, key)
      else gameStore.clear(slug)
      // Nothing to choose, and no bigger prize to try for: it goes straight into the wallet.
      const only = answer.prizes.length === 1 && !answer.prizes[0].held && (answer.won || game.prizes === 0)
      if (opening && only) {
        wanted.current = answer.prizes[0]
        await take()
        if (mine !== round.current) return
      }
      setResult(answer)
    } catch (err) {
      if (mine !== round.current) return
      if (err instanceof ApiError && err.status === 422) {
        // The game was closed, or this play is too old: nothing to wait for.
        gameStore.clear(slug)
        toast.error(err.reason)
        setResult({ won: false, coins: 0, prizes: [] })
      } else setFailed(true)
    } finally {
      if (mine === round.current) setBusy(false)
    }
  }

  // The game calls these long after it was made.
  const hooks = useRef({ ask })
  useEffect(() => {
    hooks.current = { ask }
  })

  useEffect(() => {
    let off = false
    let hide = 0
    loadGame()
      .then(({ createTowerGame }) => {
        if (off || !canvas.current) return
        tower.current = createTowerGame(
          canvas.current,
          game.game,
          game,
          {
            onHud: (layers, lives) => setHud({ layers, lives }),
            onMeter: (left, seconds) => {
              if (meter.current) meter.current.style.transform = `scaleX(${left})`
              const words = seconds === null ? 'Melting' : `${seconds} second`
              if (meterText.current && meterText.current.textContent !== words)
                meterText.current.textContent = words
            },
            onSafe: (point) => {
              setBanner(point)
              window.clearTimeout(hide)
              hide = window.setTimeout(() => setBanner(null), 1700)
            },
            onEnd: (_won, layers) => void hooks.current.ask(layers),
            onCandles: () => setStep('candles'),
            onRest: () => setStep('result'),
          },
          reduce,
        )
        setReady(true)
      })
      .catch(() => toast.error(MESSAGES.errors.generic))
    return () => {
      off = true
      window.clearTimeout(hide)
      tower.current?.destroy()
      tower.current = null
    }
    // One tower for one game; the parent gives each game its own stage.
  }, [game, reduce])

  // Back from Google: what this win was worth, once.
  const asked = useRef(false)
  useEffect(() => {
    if (!waiting || asked.current) return
    asked.current = true
    void hooks.current.ask(0, true)
  }, [waiting])

  // The tower stands above the panel, however tall that is.
  useEffect(() => {
    const el = panel.current
    if (!el) return
    const o = new ResizeObserver(() => tower.current?.setSheet(el.offsetHeight))
    o.observe(el)
    return () => o.disconnect()
  }, [step, ready])

  function begin() {
    armBeep()
    round.current++
    token.current = gameService.start(slug, game.game).then((r) => r.token)
    // Told at the end, with the result.
    token.current.catch(() => undefined)
    gameStore.clear(slug)
    setResult(null)
    setClaimed(null)
    setFailed(false)
    setBusy(false)
    setBanner(null)
    setStep('play')
    tower.current?.start()
  }

  const taking = useRef(false)
  async function take() {
    if (taking.current || !token.current) return
    taking.current = true
    setBusy(true)
    try {
      const got = await gameService.claim(await token.current, wanted.current?.id ?? null)
      gameStore.clear(slug)
      setClaimed(got)
      void queryClient.invalidateQueries({ queryKey: publicBusinessKeys.profile(slug) })
      void queryClient.invalidateQueries({ queryKey: ['wallet'] })
    } catch (err) {
      toast.error(reasonOf(err))
      // Already in the wallet: show which ones are.
      if (err instanceof ApiError && err.status === 422) void ask(hud.layers)
    } finally {
      taking.current = false
      setBusy(false)
    }
  }

  /** Signed in: show what was locked, or take what was tapped. */
  async function signedIn() {
    if (result?.locked) await ask(hud.layers, true)
    else await take()
  }

  function choose(prize: GamePrizeChoice | null) {
    wanted.current = prize
    if (isAuthenticated) void take()
    else setAskSignIn(true)
  }

  const look = LOOKS[game.game]
  const words = GAME_WORDS[game.game]
  const sure = game.safe.filter((s) => s.coins > 0 || s.prize)
  const playing = step === 'play'
  const round44 =
    'grid size-11 shrink-0 place-items-center rounded-full bg-surface text-foreground shadow-medium outline-none focus-visible:ring-2 focus-visible:ring-primary'

  return (
    <DialogContent
      showCloseButton={false}
      onKeyDown={(e) => {
        if (
          (e.code === 'Space' || e.code === 'Enter') &&
          !e.repeat &&
          (playing || step === 'candles') &&
          !(e.target as HTMLElement).closest('button')
        ) {
          e.preventDefault()
          tower.current?.tap()
        }
      }}
      className="left-0 top-0 block h-dvh w-screen max-w-none translate-x-0 translate-y-0 overflow-hidden rounded-none border-0 bg-stage p-0 sm:max-w-none"
    >
      <canvas
        ref={canvas}
        role="img"
        aria-label={`${game.name}. Tap or press Space to drop the layer.`}
        onPointerDown={(e) => {
          e.preventDefault()
          if (playing || step === 'candles') tower.current?.tap()
        }}
        className="absolute inset-0 size-full touch-none select-none"
      />

      <div className="absolute inset-x-0 top-0 z-20 mx-auto flex max-w-xl items-center gap-2 px-4 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <p className="min-w-0 truncate rounded-full bg-surface px-4 py-2.5 text-caption font-extrabold text-foreground shadow-medium">
          Level {game.level} · {game.name}
        </p>
        <span className="flex-1" />
        <button
          type="button"
          onClick={() => toggleSpinFeedback('sound')}
          aria-pressed={sound}
          aria-label="Sound"
          className={round44}
        >
          {sound ? (
            <Volume2 className="size-5" aria-hidden />
          ) : (
            <VolumeX className="size-5" aria-hidden />
          )}
        </button>
        <DialogClose aria-label="Close the game" className={round44}>
          <X className="size-5" aria-hidden />
        </DialogClose>
      </div>

      {playing && (
        <>
          <DialogTitle className="sr-only">{game.name}</DialogTitle>
          <GameHud
            game={game}
            {...hud}
            banner={banner}
            signedIn={isAuthenticated}
            timed={Boolean(look.time || look.melts)}
            meter={meter}
            meterText={meterText}
          />
        </>
      )}
      {step === 'candles' && <DialogTitle className="sr-only">Light the candles</DialogTitle>}
      <DialogDescription className="sr-only">{words.tip}</DialogDescription>

      {(step === 'intro' || step === 'result') && (
        <motion.div
          key={step}
          ref={panel}
          initial={reduce ? { opacity: 0 } : { y: '100%' }}
          animate={reduce ? { opacity: 1 } : { y: 0 }}
          transition={{ type: 'spring', stiffness: 320, damping: 34 }}
          className="absolute inset-x-0 bottom-0 z-20 mx-auto max-h-[72dvh] max-w-xl overflow-y-auto rounded-t-dialog bg-surface px-5 pt-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-foreground shadow-floating"
        >
          {step === 'intro' ? (
            <div className="space-y-4">
              <div>
                <DialogTitle className="text-title font-extrabold leading-tight">
                  {game.name}
                </DialogTitle>
                <p className="text-body text-text-secondary">{words.tip}</p>
              </div>
              <ul className="space-y-2">
                {words.dangers.map(({ icon: Icon, text }) => (
                  <li key={text} className="flex items-center gap-3 text-caption font-semibold">
                    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary-soft text-primary-active">
                      <Icon className="size-5" aria-hidden />
                    </span>
                    {text}
                  </li>
                ))}
              </ul>
              <div className="space-y-1.5 rounded-card bg-gold-soft px-4 py-3 text-caption font-semibold text-gold-foreground">
                {game.doneToday ? (
                  <p>You took today’s prize. Play for fun, the next prize comes tomorrow.</p>
                ) : (
                  game.prizes > 0 && (
                    <p className="flex items-center gap-2">
                      <Gift className="size-5 shrink-0" aria-hidden /> Stack {game.goal} layers,{' '}
                      {sure.some((s) => s.prize) ? 'win a bigger prize' : 'win a prize'} from {shop}
                    </p>
                  )
                )}
                {sure.map((s) => (
                  <p key={s.at} className="flex items-center gap-2">
                    {s.prize ? (
                      <>
                        <Gift className="size-5 shrink-0" aria-hidden /> {s.at} layers:{' '}
                        {isAuthenticated
                          ? `${s.prize.name} for ${formatRupees(s.prize.price)}, even if you lose`
                          : 'a sure prize, even if you lose'}
                      </>
                    ) : (
                      <>
                        <Coins className="size-5 shrink-0" aria-hidden /> {s.at} layers: {s.coins}{' '}
                        coins are yours even if you lose
                      </>
                    )}
                  </p>
                ))}
              </div>
              <Button fullWidth size="hero" onClick={begin} disabled={!ready}>
                {ready ? 'Start' : 'Loading…'}
              </Button>
            </div>
          ) : (
            <GameResultPanel
              shop={shop}
              game={game}
              next={next}
              layers={hud.layers}
              signedIn={isAuthenticated}
              result={result}
              failed={failed}
              claimed={claimed}
              busy={busy}
              onRetry={() => void ask(hud.layers)}
              onAgain={begin}
              onNext={onNext}
              onTake={choose}
              onUnlock={() => setAskSignIn(true)}
              onWallet={() => navigate(ROUTES.wallet)}
            />
          )}
        </motion.div>
      )}

      <SignInDialog
        open={askSignIn}
        onOpenChange={setAskSignIn}
        reason={
          result?.locked
            ? `Sign in to see your prize from ${shop}. It is kept for you.`
            : `Sign in to keep what you won at ${shop}. It is kept for you.`
        }
        onSignedIn={signedIn}
      />
    </DialogContent>
  )
}
