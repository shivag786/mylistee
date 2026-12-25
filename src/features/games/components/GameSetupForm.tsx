import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { MessageCircle, Package, Plus, Trash2, Utensils } from 'lucide-react'
import { SegmentedControl } from '@/components/navigation/SegmentedControl'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Switch } from '@/components/ui/switch'
import { ROUTES } from '@/constants/routes'
import { hoursFromNow, tillLabel } from '@/features/owner/components/grow/growTime'
import { formatRupees } from '@/features/wallet/coinMoney'
import { toast } from '@/utils/toast'
import { prizeLine } from '../gameLooks'
import { draftsFrom, normalPrice, prizeName } from '../prizeDraft'
import type { GameKey, GamePage, PrizeDraft } from '../types'
import { useOwnerGameActions } from '../useOwnerGames'
import { CustomerPreview } from './CustomerPreview'
import { PrizeSheet } from './PrizeSheet'

/** Start a game in three choices: the prizes, how many a winner sees, and for how long. */
export function GameSetupForm({ page }: { page: GamePage }) {
  const { choices, menu, last, message, safe } = page
  const { start } = useOwnerGameActions(page.game as GameKey)
  const [prizes, setPrizes] = useState<PrizeDraft[]>(() =>
    draftsFrom(last, menu, choices.comboItems).slice(0, choices.maxPrizes),
  )
  const [adding, setAdding] = useState<PrizeDraft['kind'] | null>(null)
  const [show, setShow] = useState(last?.show ?? 2)
  const [hours, setHours] = useState(last?.hours ?? choices.hours[0])
  const endsAt = useMemo(() => hoursFromNow(hours), [hours])
  const [whatsapp, setWhatsapp] = useState(false)
  const full = prizes.length >= choices.maxPrizes
  // Never more than there are prizes.
  const shown = Math.min(show, Math.max(1, prizes.length))

  function add(prize: PrizeDraft) {
    const name = prizeName(prize, menu)
    if (prizes.some((p) => prizeName(p, menu) === name))
      return void toast.info('This prize is already there')
    setPrizes([...prizes, prize])
    setAdding(null)
  }

  return (
    <Card padding="md" className="space-y-6">
      <section className="space-y-3">
        <div>
          <h2 className="text-body-lg font-bold text-foreground">1. What can they win?</h2>
          <p className="text-caption text-text-secondary">
            A dish or a combo for less. Every prize still brings you a bill. Up to{' '}
            {choices.maxPrizes}.
          </p>
        </div>
        <ul className="space-y-2">
          <AnimatePresence initial={false}>
            {prizes.map((p) => {
              const normal = normalPrice(p, menu) ?? 0
              const name = prizeName(p, menu)
              return (
                <motion.li
                  key={name}
                  layout
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  className="flex items-center gap-3 rounded-2xl border border-border bg-gold-soft py-2 pl-3 pr-1 text-gold-foreground"
                >
                  {p.kind === 'combo' ? (
                    <Package className="size-5 shrink-0" aria-hidden />
                  ) : (
                    <Utensils className="size-5 shrink-0" aria-hidden />
                  )}
                  <span className="line-clamp-2 min-w-0 flex-1 text-caption font-bold leading-tight">
                    {name}
                  </span>
                  <span className="shrink-0 text-right text-caption">
                    <s className="opacity-70">{formatRupees(normal)}</s>{' '}
                    <b className="text-body">{formatRupees(p.price)}</b>
                  </span>
                  <button
                    type="button"
                    aria-label={`Remove ${name}`}
                    onClick={() => setPrizes(prizes.filter((x) => x !== p))}
                    className="grid size-11 shrink-0 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    <Trash2 className="size-4" aria-hidden />
                  </button>
                </motion.li>
              )
            })}
          </AnimatePresence>
        </ul>
        {menu.length === 0 ? (
          <p className="text-caption text-text-secondary">
            Prizes come from your menu.{' '}
            <Link to={ROUTES.owner.products} className="font-semibold text-primary hover:underline">
              Add a dish first
            </Link>
          </p>
        ) : (
          !full && (
            <div className="grid grid-cols-2 gap-2 sm:max-w-md">
              <Button
                variant="outline"
                size="md"
                className="px-2"
                leftIcon={<Plus className="size-4" />}
                onClick={() => setAdding('product')}
              >
                Dish discount
              </Button>
              <Button
                variant="outline"
                size="md"
                className="px-2"
                leftIcon={<Plus className="size-4" />}
                onClick={() => setAdding('combo')}
              >
                Combo
              </Button>
            </div>
          )
        )}
      </section>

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
            if (Number(v) > prizes.length) toast.info(`Add ${v} prizes first`)
            else setShow(Number(v))
          }}
        />
      </section>

      <section className="space-y-3">
        <div>
          <h2 className="text-body-lg font-bold text-foreground">3. For how long?</h2>
          <p className="text-caption text-text-secondary">
            The game stops by itself. A prize won now works{' '}
            {tillLabel(choices.prizeUntil)}, when you close.
          </p>
        </div>
        <SegmentedControl<string>
          ariaLabel="How long the game runs"
          className="grid w-full grid-cols-2 sm:max-w-md"
          options={choices.hours.map((h) => ({
            value: String(h),
            label: `${h / 24} ${h === 24 ? 'day' : 'days'} (${h} hours)`,
          }))}
          value={String(hours)}
          onChange={(v) => setHours(Number(v))}
        />
        <p className="text-body font-bold text-foreground">Runs {tillLabel(endsAt)}</p>
      </section>

      {prizes.length > 0 && (
        <CustomerPreview
          name={page.name}
          line={prizeLine(shown)}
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
          disabled={prizes.length === 0}
          isLoading={start.isPending}
          onClick={() =>
            start.mutate(
              { hours, show: shown, message: whatsapp && Boolean(message?.ready), prizes },
              {
                onSuccess: () =>
                  toast.success(`${page.name} is on`, 'Customers see it on your shop page now.'),
              },
            )
          }
        >
          {prizes.length === 0 ? 'Add a prize to start' : `Start ${page.name}`}
        </Button>
        <p className="text-center text-small text-text-secondary">
          Customers can play any number of times. The same prize is not given again till they use
          it.
          {safe.length > 0 &&
            ` A player who loses after ${safe.map((s) => s.at).join(' or ')} layers keeps ${safe.map((s) => s.coins).join(' or ')} coins of your shop, once a day.`}
        </p>
      </div>

      {adding && (
        <PrizeSheet
          kind={adding}
          menu={menu}
          comboItems={choices.comboItems}
          onClose={() => setAdding(null)}
          onAdd={add}
        />
      )}
    </Card>
  )
}
