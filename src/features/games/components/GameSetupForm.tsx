import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { MessageCircle } from 'lucide-react'
import { SegmentedControl } from '@/components/navigation/SegmentedControl'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Switch } from '@/components/ui/switch'
import { ROUTES } from '@/constants/routes'
import { RunWindowPicker } from '@/features/owner/components/grow/RunWindowPicker'
import { hoursFromNow, tillLabel } from '@/features/owner/components/grow/growTime'
import { CUSTOM, customTimes, newWindow } from '@/features/owner/prizeTime'
import { formatRupees } from '@/features/wallet/coinMoney'
import { momentText } from '@/utils/timeLeft'
import { toast } from '@/utils/toast'
import { prizeLine } from '../gameLooks'
import { draftsFrom, normalPrice, prizeKey, prizeName, safeIdea } from '../prizeDraft'
import type { GameKey, GamePage, PrizeDraft } from '../types'
import { useOwnerGameActions } from '../useOwnerGames'
import { CustomerPreview } from './CustomerPreview'
import { PrizeBox } from './PrizeBox'
import { PrizeSheet } from './PrizeSheet'

const LENGTH: Record<number, string> = { 24: '1 day', 48: '2 days', 168: '1 week', 720: '1 month' }

/** Start a game: which layers win which prizes, how many a winner sees, and for how long. */
export function GameSetupForm({ page }: { page: GamePage }) {
  const { choices, menu, last, message, safe } = page
  const { start } = useOwnerGameActions(page.game as GameKey)
  /** Every place for prizes: the layers on the way, then finishing (null). */
  const places: (number | null)[] = [...choices.layers, null]
  const goal = page.goal ?? 0
  const placeName = (at: number | null) =>
    at === null ? `At ${goal} layers (full tower)` : `At ${at} layers`
  const [all, setAll] = useState<PrizeDraft[]>(() => draftsFrom(last, menu, choices.comboItems))
  const [off, setOff] = useState<(number | null)[]>(() =>
    last ? places.filter((at) => !last.prizes.some((p) => p.at === at)) : [],
  )
  const isOn = (at: number | null) => !off.includes(at)
  const prizes = all.filter((p) => isOn(p.at))
  const big = prizes.filter((p) => p.at === null)
  const empty = places.filter((at) => isOn(at) && !all.some((p) => p.at === at))
  const [open, setOpen] = useState<{
    kind: PrizeDraft['kind']
    at: number | null
    edit: PrizeDraft | null
  } | null>(null)
  const [show, setShow] = useState(last?.show ?? 2)
  const [run, setRun] = useState(() =>
    newWindow(String(last && choices.hours.includes(last.hours) ? last.hours : choices.hours[0])),
  )
  const own = run.length === CUSTOM ? customTimes(run) : null
  const hours = run.length === CUSTOM ? null : Number(run.length)
  const endsAt = useMemo(
    () => (hours !== null ? hoursFromNow(hours) : (own?.till.toISOString() ?? null)),
    // The two times are typed: the same words are the same moment.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [hours, run.from, run.till],
  )
  const [whatsapp, setWhatsapp] = useState(false)
  // Never more than there are prizes.
  const shown = Math.min(show, Math.max(1, big.length))
  const problem =
    off.length === places.length
      ? 'Switch on at least one prize'
      : empty.length > 0
        ? `Add a prize for ${empty[0] ?? goal} layers, or switch it off`
        : endsAt === null
          ? 'Set the start and end time'
          : null

  function put(prize: PrizeDraft, instead: PrizeDraft | null = null) {
    const key = prizeKey(prize, menu)
    if (all.some((p) => p !== instead && prizeKey(p, menu) === key))
      return void toast.info('This prize is already there')
    setAll(instead ? all.map((p) => (p === instead ? prize : p)) : [...all, prize])
    setOpen(null)
  }

  return (
    <Card padding="md" className="space-y-6">
      <section className="space-y-3">
        <div>
          <h2 className="text-body-lg font-bold text-foreground">1. What can they win?</h2>
          <p className="text-caption text-text-secondary">
            Give a prize at one place or at each. A dish or a combo for less, so every prize still
            brings you a bill.
          </p>
        </div>
        {menu.length === 0 ? (
          <p className="text-caption text-text-secondary">
            Prizes come from your menu.{' '}
            <Link to={ROUTES.owner.products} className="font-semibold text-primary hover:underline">
              Add a dish first
            </Link>
          </p>
        ) : (
          places.map((at) => (
            <PrizeBox
              key={at ?? 'goal'}
              layers={at ?? goal}
              title={placeName(at)}
              hint={
                at === null ? 'The big prize' : 'The small prize, even if the tower falls later'
              }
              on={isOn(at)}
              onSwitch={(on) => setOff(on ? off.filter((x) => x !== at) : [...off, at])}
              prizes={all.filter((p) => p.at === at)}
              max={choices.maxPrizes}
              idea={at === null ? null : safeIdea(big, menu, at)}
              menu={menu}
              onNew={(kind) => setOpen({ kind, at, edit: null })}
              onAdd={(p) => put(p)}
              onEdit={(p) => setOpen({ kind: p.kind, at, edit: p })}
              onRemove={(p) => setAll(all.filter((x) => x !== p))}
            />
          ))
        )}
      </section>

      {big.length > 1 && (
        <section className="space-y-3">
          <div>
            <h2 className="text-body-lg font-bold text-foreground">
              2. How many prizes does a winner see?
            </h2>
            <p className="text-caption text-text-secondary">
              {shown === 1
                ? 'The winner gets the one shown.'
                : `The winner sees ${shown} and takes 1.`}
            </p>
          </div>
          <SegmentedControl<string>
            ariaLabel="Prizes a winner sees"
            className="grid w-full grid-cols-3 sm:max-w-md"
            options={choices.show.map((n) => ({ value: String(n), label: String(n) }))}
            value={String(shown)}
            onChange={(v) => {
              if (Number(v) > big.length) toast.info(`Add ${v} prizes first`)
              else setShow(Number(v))
            }}
          />
        </section>
      )}

      <section className="space-y-3">
        <div>
          <h2 className="text-body-lg font-bold text-foreground">
            {big.length > 1 ? 3 : 2}. For how long?
          </h2>
          <p className="text-caption text-text-secondary">
            The game stops by itself. A prize won now works {tillLabel(choices.prizeUntil)}, when
            you close.
          </p>
        </div>
        <RunWindowPicker
          label="How long the game runs"
          options={choices.hours.map((h) => ({
            value: String(h),
            label: LENGTH[h] ?? `${h} hours`,
          }))}
          value={run}
          onChange={setRun}
        />
        {endsAt && (
          <p className="text-body font-bold text-foreground">
            {own?.from
              ? `Starts ${momentText(own.from.toISOString())}, runs ${tillLabel(endsAt)}`
              : `Runs ${tillLabel(endsAt)}`}
          </p>
        )}
      </section>

      {prizes.length > 0 && (
        <CustomerPreview
          name={page.name}
          line={prizeLine(big.length > 0 ? shown : 0, prizes.find((p) => p.at !== null)?.at)}
          action="Play"
          endsAt={endsAt}
          prize={{
            title: prizeName(prizes[0], menu),
            normalPrice: normalPrice(prizes[0], menu),
            payPrice: prizes[0].price,
            expiresAt: choices.prizeUntil,
          }}
        />
      )}

      {message && (
        <label className="flex items-start gap-3 rounded-2xl border border-border p-3">
          <MessageCircle className="mt-0.5 size-5 shrink-0 text-success" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block text-body font-bold text-foreground">
              Call winners back on WhatsApp
            </span>
            <span className="block text-caption text-text-secondary">
              {!message.ready
                ? 'Coming soon. Listee will switch it on after WhatsApp approves the message.'
                : (message.blockedReason ??
                  `“You won. Tap to play again.” The link opens your shop. Once per winner${message.price !== null ? `, ${formatRupees(message.price)} each from your WhatsApp balance` : ''}.`)}
            </span>
          </span>
          <Switch
            checked={whatsapp && message.ready}
            onCheckedChange={setWhatsapp}
            disabled={!message.ready || message.blockedReason !== null}
            aria-label="Call winners back on WhatsApp"
          />
        </label>
      )}

      <div className="space-y-2">
        <Button
          fullWidth
          size="hero"
          disabled={problem !== null}
          isLoading={start.isPending}
          onClick={() =>
            start.mutate(
              {
                hours,
                startsAt: own?.from?.toISOString() ?? null,
                endsAt: own?.till.toISOString() ?? null,
                show: shown,
                message: whatsapp && Boolean(message?.ready),
                prizes,
              },
              {
                onSuccess: () =>
                  own?.from
                    ? toast.success(`${page.name} is set`, 'It starts by itself at your time.')
                    : toast.success(
                        `${page.name} is on`,
                        'Customers see it on your shop page now.',
                      ),
              },
            )
          }
        >
          {problem ?? `Start ${page.name}`}
        </Button>
        <p className="text-center text-small text-text-secondary">
          One prize a day for each customer from this game. They can play on for fun.
          {safe.length > 0 &&
            prizes.every((p) => p.at === null) &&
            ` A player who loses after ${safe.map((s) => s.at).join(' or ')} layers keeps ${safe.map((s) => s.coins).join(' or ')} coins of your shop, once a day.`}
        </p>
      </div>

      {open && (
        <PrizeSheet
          kind={open.kind}
          at={open.at}
          place={placeName(open.at)}
          start={open.edit}
          menu={menu}
          comboItems={choices.comboItems}
          onClose={() => setOpen(null)}
          onAdd={(prize) => put(prize, open.edit)}
        />
      )}
    </Card>
  )
}
