import { useEffect, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { Camera, Volume2, VolumeX, X } from 'lucide-react'
import pot from '@/assets/loot/matka.webp'
import { Button } from '@/components/ui/button'
import { DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { MESSAGES } from '@/constants/messages'
import { toggleSpinFeedback, useSpinFeedback } from '@/features/spinner/spinFeedback'
import { armBeep } from '@/utils/beep'
import { cn } from '@/utils/cn'
import { toast } from '@/utils/toast'
import { mayFeelTurns, watchHeading } from '../engine/heading'
import { createLootGame, PLAY_SECONDS, type LootGame } from '../engine/lootGame'
import { lootService } from '../lootService'
import { lootSound } from '../lootSound'
import { LOOT_WORDS } from '../lootWords'
import type { LootLanguage, LootResult } from '../types'

type Step = 'intro' | 'play' | 'pot' | 'result'
/** Knocks that open the pot. */
const KNOCKS = 3
/** The last seconds are heard. */
const HURRY = 10
/** A finger that moved less than this has tapped. */
const TAP = 12
/** How long the note about the camera stays. */
const NOTE = 5

interface LootStageProps {
  slug: string | null
  language: LootLanguage
  onClose: () => void
  onMenu?: () => void
}

/**
 * One minute of hide and seek over the whole screen, in the phone's camera or in a
 * drawn street. A trial: it says so, and gives no prize.
 */
export function LootStage({ slug, language, onClose, onMenu }: LootStageProps) {
  const reduce = useReducedMotion() ?? false
  const sound = useSpinFeedback('sound')
  // State, not a ref: the dialog puts it in the page a moment after this mounts.
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null)
  const video = useRef<HTMLVideoElement>(null)
  const stream = useRef<MediaStream | null>(null)
  const game = useRef<LootGame | null>(null)
  const gone = useRef(false)
  const unwatch = useRef<(() => void) | null>(null)
  const finger = useRef<{ id: number; x: number; y: number; way: number } | null>(null)
  const [lang, setLang] = useState(language)
  const [ready, setReady] = useState(false)
  const [step, setStep] = useState<Step>('intro')
  const [level, setLevel] = useState(1)
  const [seen, setSeen] = useState(false)
  /** The phone tells its turns; else a finger or the arrow keys turn. */
  const [turns, setTurns] = useState(false)
  const [seconds, setSeconds] = useState(PLAY_SECONDS)
  const [result, setResult] = useState<LootResult | null>(null)
  const [knocks, setKnocks] = useState(0)
  /** They asked for the camera and it did not open: said in the first seconds. */
  const [refused, setRefused] = useState(false)
  const t = LOOT_WORDS[lang]

  // The game calls these long after it was made.
  const now = useRef({ t, slug })
  useEffect(() => {
    now.current = { t, slug }
  })

  useEffect(() => {
    if (!canvas) return
    gone.current = false
    let stale = false
    createLootGame(
      canvas,
      {
        words: (line) => now.current.t.lines[line],
        bang: (n) => (n > 1 ? now.current.t.inARow(n) : now.current.t.bang),
        behind: (somebody) => (somebody ? now.current.t.found : now.current.t.empty),
        onLine: lootSound.say,
        onLevel: setLevel,
        onSight: setSeen,
        onSeconds: (left) => {
          setSeconds(left)
          if (left > 0 && left <= HURRY) lootSound.tick()
        },
        onThrow: lootSound.throw,
        onHit: lootSound.hit,
        onKnock: lootSound.thud,
        onMiss: lootSound.miss,
        onStep: lootSound.step,
        onEnd: (end) => {
          setResult(end)
          setKnocks(0)
          setStep(end.won ? 'pot' : 'result')
          if (!end.won) lootSound.over()
          // Only a count: the customer is not stopped when it does not arrive.
          if (now.current.slug) lootService.played(now.current.slug, end).catch(() => undefined)
        },
      },
      reduce,
    )
      .then((made) => {
        if (stale) return made.destroy()
        game.current = made
        setReady(true)
      })
      .catch(() => !stale && toast.error(MESSAGES.errors.generic))
    return () => {
      stale = true
      gone.current = true
      unwatch.current?.()
      unwatch.current = null
      game.current?.destroy()
      game.current = null
      stream.current?.getTracks().forEach((track) => track.stop())
      stream.current = null
      lootSound.hush()
    }
  }, [canvas, reduce])

  async function begin(withCamera: boolean) {
    armBeep()
    setRefused(false)
    const turning = mayFeelTurns()
    if (withCamera && !stream.current) {
      try {
        const got = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment', width: { ideal: 1280 } },
          audio: false,
        })
        if (gone.current || !video.current) return got.getTracks().forEach((track) => track.stop())
        stream.current = got
        video.current.srcObject = got
        await video.current.play()
      } catch {
        // Refused, in use or not there: the street is always there.
        stream.current?.getTracks().forEach((track) => track.stop())
        stream.current = null
        if (gone.current) return
        setRefused(true)
      }
    }
    if ((await turning) && !unwatch.current && !gone.current)
      unwatch.current = watchHeading((heading) => {
        setTurns(true)
        game.current?.turnTo(heading)
      })
    if (gone.current) return
    game.current?.setCamera(withCamera && stream.current ? video.current : null)
    setResult(null)
    setStep('play')
    game.current?.start()
  }

  function knock() {
    if (knocks >= KNOCKS) return
    const n = knocks + 1
    setKnocks(n)
    lootSound.knock(n)
    if (n === KNOCKS) {
      lootSound.open()
      window.setTimeout(() => !gone.current && setStep('result'), reduce ? 0 : 650)
    }
  }

  const round44 =
    'grid size-11 shrink-0 place-items-center rounded-full bg-surface text-foreground shadow-medium outline-none focus-visible:ring-2 focus-visible:ring-primary'

  return (
    <DialogContent
      lang={lang}
      showCloseButton={false}
      onKeyDown={(e) => {
        if (step !== 'play') return
        if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
          e.preventDefault()
          game.current?.turnBy(e.code === 'ArrowLeft' ? 60 : -60)
        } else if (e.code === 'Space' && !e.repeat && !(e.target as HTMLElement).closest('button')) {
          e.preventDefault()
          game.current?.throwAhead()
        }
      }}
      className="left-0 top-0 block h-dvh w-screen max-w-none translate-x-0 translate-y-0 overflow-hidden rounded-none border-0 bg-stage p-0 sm:max-w-none"
    >
      <canvas
        ref={setCanvas}
        role="img"
        aria-label={t.canvas}
        onPointerDown={(e) => {
          e.preventDefault()
          if (finger.current) return
          e.currentTarget.setPointerCapture(e.pointerId)
          finger.current = { id: e.pointerId, x: e.clientX, y: e.clientY, way: 0 }
        }}
        onPointerMove={(e) => {
          const f = finger.current
          if (f?.id !== e.pointerId) return
          const dx = e.clientX - f.x
          const tapping = f.way < TAP
          f.way += Math.hypot(dx, e.clientY - f.y)
          f.x = e.clientX
          f.y = e.clientY
          if (!tapping) game.current?.turnBy(dx)
        }}
        onPointerUp={(e) => {
          const f = finger.current
          if (f?.id !== e.pointerId) return
          finger.current = null
          if (f.way >= TAP) return
          const box = e.currentTarget.getBoundingClientRect()
          game.current?.throwAt(e.clientX - box.left, e.clientY - box.top)
        }}
        onPointerCancel={() => (finger.current = null)}
        className={cn('absolute inset-0 size-full touch-none select-none', step === 'play' && 'cursor-crosshair')}
      />
      {/* Drawn on the canvas; it has to be in the page to play on iPhones. */}
      <video ref={video} playsInline muted aria-hidden className="pointer-events-none absolute size-px opacity-0" />

      <div className="absolute inset-x-0 top-0 z-20 mx-auto max-w-xl space-y-2 px-4 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <div className="flex items-center gap-2">
          <p className="min-w-0 truncate rounded-full bg-surface px-3 py-2.5 sm:px-4 text-caption font-extrabold text-foreground shadow-medium">
            {step === 'play' ? t.level(level) : t.name}
          </p>
          <span className="flex-1" />
          <button
            type="button"
            lang={lang === 'hi' ? 'en' : 'hi'}
            onClick={() => setLang(lang === 'hi' ? 'en' : 'hi')}
            className="h-11 shrink-0 rounded-full bg-surface px-3 text-caption sm:px-4 font-bold text-foreground shadow-medium outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            {t.otherLanguage}
          </button>
          <button
            type="button"
            onClick={() => {
              lootSound.hush()
              toggleSpinFeedback('sound')
            }}
            aria-pressed={sound}
            aria-label={t.sound}
            className={round44}
          >
            {sound ? <Volume2 className="size-5" aria-hidden /> : <VolumeX className="size-5" aria-hidden />}
          </button>
          <DialogClose aria-label={t.close} className={round44}>
            <X className="size-5" aria-hidden />
          </DialogClose>
        </div>
        {step === 'play' && (
          <div className="flex items-center gap-3 rounded-full bg-surface py-1.5 pl-4 pr-1.5 shadow-medium">
            <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-surface-muted" aria-hidden>
              <div
                className={cn(
                  'h-full origin-left rounded-full transition-transform duration-1000 ease-linear',
                  seconds <= HURRY ? 'bg-gold' : 'bg-primary',
                )}
                style={{ transform: `scaleX(${seconds / PLAY_SECONDS})` }}
              />
            </div>
            <span className="text-caption font-extrabold tabular-nums text-foreground">{t.seconds(seconds)}</span>
            <span className="rounded-full bg-gold px-3 py-1 text-small font-bold text-gold-foreground">{seen ? t.hints[level - 1] : turns ? t.turnPhone : t.swipe}</span>
          </div>
        )}
        {step === 'play' && refused && seconds > PLAY_SECONDS - NOTE && (
          <p role="status" className="rounded-full bg-surface px-4 py-2 text-center text-caption font-semibold text-foreground shadow-medium">
            {t.cameraOff}
          </p>
        )}
      </div>

      {step === 'play' && <DialogTitle className="sr-only">{t.name}</DialogTitle>}
      <DialogDescription className="sr-only">{t.intro}</DialogDescription>

      {step === 'pot' && (
        <div className="absolute inset-0 z-10 grid place-content-center justify-items-center gap-4 bg-black/60 p-6 text-center">
          <DialogTitle className="text-title font-extrabold text-white" aria-live="polite">
            {knocks === 0 ? t.tapPot : (t.cracks[knocks - 1] ?? t.wonTitle)}
          </DialogTitle>
          <motion.button
            type="button"
            aria-label={t.pot}
            onClick={knock}
            autoFocus
            animate={
              reduce
                ? { scale: 1 }
                : knocks === 0
                  ? { scale: [1, 1.05, 1] }
                  : { rotate: knocks % 2 ? -9 : 9, scale: knocks === KNOCKS ? 1.35 : 1 + knocks * 0.07 }
            }
            transition={knocks === 0 ? { duration: 0.9, repeat: Infinity } : { type: 'spring', stiffness: 500, damping: 9 }}
            className="rounded-card p-3 outline-none focus-visible:ring-4 focus-visible:ring-gold"
          >
            <img src={pot} alt="" width={210} height={190} className="h-auto w-52" />
          </motion.button>
        </div>
      )}

      {(step === 'intro' || step === 'result') && (
        <motion.div
          key={step}
          initial={reduce ? { opacity: 0 } : { y: '100%' }}
          animate={reduce ? { opacity: 1 } : { y: 0 }}
          transition={{ type: 'spring', stiffness: 320, damping: 34 }}
          className="absolute inset-x-0 bottom-0 z-20 mx-auto max-h-[72dvh] max-w-xl space-y-4 overflow-y-auto rounded-t-dialog bg-surface px-5 pt-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-foreground shadow-floating"
        >
          {step === 'intro' ? (
            <>
              <div>
                <DialogTitle className="text-title font-extrabold leading-tight">{t.cardTitle}</DialogTitle>
                <p className="text-body text-text-secondary">{t.intro}</p>
              </div>
              <ol className="space-y-2">
                {t.steps.map((text, i) => (
                  <li key={text} className="flex items-center gap-3 text-caption font-semibold">
                    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary-soft font-extrabold text-primary-active">
                      {i + 1}
                    </span>
                    {text}
                  </li>
                ))}
              </ol>
              <p className="rounded-xl bg-gold-soft px-4 py-2.5 text-caption font-semibold text-gold-foreground">{t.trial}</p>
              <Starts ready={ready} t={t} onStart={begin} />
            </>
          ) : (
            result && (
              <>
                <div>
                  <DialogTitle className="text-title font-extrabold leading-tight">{result.won ? t.wonTitle : t.lostTitle}</DialogTitle>
                  <p className="text-body text-text-secondary">{result.won ? t.wonLine(result.seconds) : t.lostLine(result.caught)}</p>
                </div>
                <p className="rounded-xl bg-gold-soft px-4 py-2.5 text-caption font-semibold text-gold-foreground">{t.trial}</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  <Button fullWidth size="hero" onClick={() => void begin(stream.current !== null)}>
                    {t.again}
                  </Button>
                  <Button fullWidth size="hero" variant="outline" onClick={onMenu ?? onClose}>
                    {onMenu ? t.menu : t.close}
                  </Button>
                </div>
              </>
            )
          )}
        </motion.div>
      )}
    </DialogContent>
  )
}

/** The two ways to play: in the camera, where there is one, or in the street. */
function Starts({
  ready,
  t,
  onStart,
}: {
  ready: boolean
  t: (typeof LOOT_WORDS)[LootLanguage]
  onStart: (withCamera: boolean) => Promise<void>
}) {
  const [asking, setAsking] = useState(false)
  const hasCamera = Boolean(navigator.mediaDevices?.getUserMedia)

  return (
    <div className="space-y-2">
      {hasCamera && (
        <>
          <Button
            fullWidth
            size="hero"
            disabled={!ready || asking}
            onClick={() => {
              setAsking(true)
              void onStart(true)
            }}
          >
            <Camera className="size-5" aria-hidden /> {ready && !asking ? t.camera : t.loading}
          </Button>
          <p className="text-center text-small text-text-secondary">{t.cameraNote}</p>
        </>
      )}
      <Button fullWidth size="hero" variant={hasCamera ? 'outline' : 'primary'} disabled={!ready || asking} onClick={() => void onStart(false)}>
        {t.noCamera}
      </Button>
    </div>
  )
}
