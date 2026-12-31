import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, Landmark, Lock } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { MESSAGES } from '@/constants/messages'
import { ROUTES } from '@/constants/routes'
import { formatRupees } from '@/features/wallet/coinMoney'
import { ApiError } from '@/types/api'
import { cn } from '@/utils/cn'
import { storage } from '@/utils/storage'
import { toast } from '@/utils/toast'
import { useAnswerUpi, useUpiChecks } from '../hooks/useOrders'
import { useUpiAuto } from '../hooks/useUpiAuto'
import { dayIST, istDate, timeIST } from '../orderStage'
import type { Order } from '../orderTypes'
import { useAccess } from '../staffAccess'

/** "Later" on old payments: asked again the next day. */
const LATER_KEY = 'listee.upi.later'
/** Payments asked about at once above the list; the rest follow as these are answered. */
const SHOWN = 3

const amountOf = (o: Order) => o.upiAmount ?? o.total

function useAnswer() {
  const answer = useAnswerUpi()
  const { guard } = useAccess()
  const [missed, setMissed] = useState<Order | null>(null)
  function say(order: Order, received: boolean) {
    guard('settle_bills', () =>
      answer.mutate(
        { ids: [order.id], received },
        {
          onSuccess: () => {
            setMissed(received ? null : order)
            if (received) toast.success(`${formatRupees(amountOf(order))} received`, `Order #${order.token}`)
          },
          onError: (e) => toast.error(e instanceof ApiError ? e.reason : MESSAGES.errors.generic),
        },
      ),
    )
  }
  return {
    say,
    busy: answer.isPending,
    after: missed && <NotReceived order={missed} busy={answer.isPending} onReceived={() => say(missed, true)} onClose={() => setMissed(null)} />,
  }
}

function YesNo({ order, say, busy }: { order: Order; say: (o: Order, received: boolean) => void; busy: boolean }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <Button size="md" variant="outline" className="px-2 text-destructive" disabled={busy} onClick={() => say(order, false)}>
        Not received
      </Button>
      <Button size="md" variant="success" className="px-2" leftIcon={<Check className="size-5" />} disabled={busy} onClick={() => say(order, true)}>
        Received
      </Button>
    </div>
  )
}

/** On an order's own card: did its UPI money reach the bank? */
export function UpiCheck({ order }: { order: Order }) {
  const { say, busy, after } = useAnswer()
  const auto = useUpiAuto(order)
  const open = order.status === 'placed' || order.status === 'confirmed'
  if (!open || (order.upiState !== 'waiting' && order.upiState !== 'missing') || auto) return after
  return (
    <>
      {order.upiState === 'waiting' ? (
        <div className="space-y-2 rounded-xl bg-violet-50 p-2.5 dark:bg-violet-950/40">
          <p className="text-caption font-bold text-foreground">Did {formatRupees(amountOf(order))} reach your bank?</p>
          <YesNo order={order} say={say} busy={busy} />
        </div>
      ) : (
        <div className="flex items-center justify-between gap-2 rounded-xl bg-destructive-soft px-3 py-1.5 text-caption text-foreground">
          <span>
            <b>{formatRupees(amountOf(order))}</b> not received by UPI
          </span>
          <button type="button" disabled={busy} onClick={() => say(order, true)} className="min-h-9 shrink-0 font-semibold text-primary underline">
            Mark received
          </button>
        </div>
      )}
      {after}
    </>
  )
}

/**
 * Above the orders: the UPI payments to look for in the bank, old ones to clear
 * first, and Listee Pay for a shop that checks many by hand.
 */
export function UpiChecksPanel({ claims }: { claims: boolean }) {
  const { can, isStaff } = useAccess()
  const { data } = useUpiChecks(can('settle_bills'))
  const { say, busy, after } = useAnswer()
  const today = istDate(new Date())
  const [clearing, setClearing] = useState(false)
  const [later, setLater] = useState(() => storage.get(LATER_KEY) === today)
  if (!data) return null
  const waiting = claims ? data.waiting : []
  const suggest = data.suggestListeePay && !isStaff

  return (
    <>
      <AnimatePresence initial={false}>
        {data.old.length > 0 && (
          <Strip key="old" icon={<Landmark className="size-5" />} title={oldTitle(data.old.length)} text={`${formatRupees(sum(data.old))} is not confirmed yet.`}>
            <Button size="sm" onClick={() => setClearing(true)}>
              Check now
            </Button>
          </Strip>
        )}
        {waiting.length > 0 && (
          <motion.ul key="claims" layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {waiting.slice(0, SHOWN).map((o) => (
              <motion.li key={o.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-3 rounded-2xl border-2 border-violet-300 bg-surface p-3.5">
                <div className="flex items-start gap-3">
                  <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-violet-100 text-violet-700">
                    <Landmark className="size-5" aria-hidden />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-body-lg font-extrabold text-foreground">Did {formatRupees(amountOf(o))} reach your bank?</span>
                    <span className="block truncate text-caption text-text-secondary">
                      Order #{o.token} · {o.customerName || 'Customer'} chose UPI at {timeIST(o.upiAskedAt)}
                    </span>
                  </span>
                </div>
                <YesNo order={o} say={say} busy={busy} />
              </motion.li>
            ))}
          </motion.ul>
        )}
        {waiting.length > SHOWN && (
          <p key="more" className="text-caption font-semibold text-text-secondary">
            {waiting.length - SHOWN} more to check after these.
          </p>
        )}
        {suggest && (
          <Strip key="pay" gold icon={<Lock className="size-5" />} title={`${data.today} UPI bills checked by hand today`} text="Listee Pay marks them paid for you.">
            <SeeListeePay />
          </Strip>
        )}
      </AnimatePresence>
      {after}
      {data.old.length > 0 && (clearing || !later) && (
        <OldPayments
          orders={data.old}
          onClose={() => {
            storage.set(LATER_KEY, today)
            setLater(true)
            setClearing(false)
          }}
        />
      )}
    </>
  )
}

const sum = (orders: Order[]) => orders.reduce((s, o) => s + amountOf(o), 0)
const oldTitle = (n: number) => (n === 1 ? 'Clear 1 old UPI payment' : `Clear ${n} old UPI payments`)

function SeeListeePay() {
  return (
    <Button asChild size="sm" variant="secondary">
      <Link to={ROUTES.owner.listeePay}>See Listee Pay</Link>
    </Button>
  )
}

function Strip({ icon, title, text, gold = false, children }: { icon: ReactNode; title: string; text: string; gold?: boolean; children: ReactNode }) {
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      className={cn('flex flex-wrap items-center gap-3 rounded-2xl p-3', gold ? 'bg-gold/20' : 'bg-warning-soft')}
    >
      <span className={cn('grid size-10 shrink-0 place-items-center rounded-xl', gold ? 'bg-gold text-gold-foreground' : 'bg-warning text-warning-foreground')}>{icon}</span>
      <span className="min-w-[10rem] flex-1">
        <span className="block text-body font-bold text-foreground">{title}</span>
        <span className="block text-caption text-text-secondary">{text}</span>
      </span>
      {children}
    </motion.div>
  )
}

/** Payments of earlier days nobody answered: one tap each, or all at once. */
function OldPayments({ orders, onClose }: { orders: Order[]; onClose: () => void }) {
  const answer = useAnswerUpi()
  const say = (ids: string[], received: boolean) =>
    answer.mutate(
      { ids, received },
      {
        onSuccess: (left) => {
          toast.success(received ? 'Marked received' : 'Marked not received')
          if (left.old.length === 0) onClose()
        },
        onError: (e) => toast.error(e instanceof ApiError ? e.reason : MESSAGES.errors.generic),
      },
    )
  return (
    <Dialog open onOpenChange={(o) => !o && !answer.isPending && onClose()}>
      <DialogContent className="flex max-h-[92dvh] max-w-lg flex-col gap-4">
        <DialogHeader>
          <DialogTitle>{oldTitle(orders.length)}</DialogTitle>
          <DialogDescription>
            {formatRupees(sum(orders))} is not confirmed yet. Check your bank and tap one button for each.
          </DialogDescription>
        </DialogHeader>
        <ul className="-mx-1 min-h-0 flex-1 space-y-3 overflow-y-auto px-1">
          {orders.map((o) => (
            <motion.li key={o.id} layout="position" className="space-y-2.5 rounded-2xl border border-border p-3">
              <div className="flex items-start justify-between gap-3">
                <span className="min-w-0">
                  <span className="block truncate text-body font-bold text-foreground">
                    #{o.token} · {o.customerName || 'Customer'}
                  </span>
                  <span className="block text-small text-text-secondary">
                    {dayIST(o.upiAskedAt)}, {timeIST(o.upiAskedAt)}
                  </span>
                </span>
                <span className="shrink-0 text-lg font-extrabold tabular-nums text-foreground">{formatRupees(amountOf(o))}</span>
              </div>
              <YesNo order={o} say={(order, received) => say([order.id], received)} busy={answer.isPending} />
            </motion.li>
          ))}
        </ul>
        <DialogFooter className="grid grid-cols-2 gap-2 sm:grid">
          <Button size="md" variant="outline" onClick={onClose} disabled={answer.isPending}>
            Later
          </Button>
          <Button size="md" variant="secondary" leftIcon={<Check className="size-5" />} isLoading={answer.isPending} onClick={() => say(orders.map((o) => o.id), true)}>
            {orders.length === 1 ? 'Received' : orders.length === 2 ? 'Both received' : `All ${orders.length} received`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** After "Not received": what the customer sees, a way back, and how it stands this week. */
function NotReceived({ order, busy, onReceived, onClose }: { order: Order; busy: boolean; onReceived: () => void; onClose: () => void }) {
  const { isStaff } = useAccess()
  const { data } = useUpiChecks()
  const week = data?.week
  return (
    <Dialog open onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent className="max-h-[92dvh] max-w-md overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            Order #{order.token} is unpaid · {formatRupees(amountOf(order))}
          </DialogTitle>
          <DialogDescription>
            {order.customerName || 'The customer'} now sees that the money was not found, with a button to pay again.
          </DialogDescription>
        </DialogHeader>
        <Button size="md" variant="outline" fullWidth leftIcon={<Check className="size-5" />} disabled={busy} onClick={onReceived}>
          Mark received instead
        </Button>
        {!isStaff && (
          <Strip gold icon={<Lock className="size-5" />} title="This cannot happen with Listee Pay" text="A bill there is never paid before the money is.">
            <SeeListeePay />
          </Strip>
        )}
        {week && week.checked > 0 && (
          <dl className="space-y-1.5 rounded-xl border border-border p-3 text-caption">
            <p className="font-bold text-foreground">Your UPI, last 7 days</p>
            <Line label="Bills you checked by hand" value={String(week.checked)} />
            <Line label="Not received" value={String(week.missing)} />
            <Line label="Money not received" value={formatRupees(week.missingAmount)} strong />
          </dl>
        )}
        <Button size="md" variant="ghost" fullWidth onClick={onClose} disabled={busy}>
          Back to orders
        </Button>
      </DialogContent>
    </Dialog>
  )
}

function Line({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-text-secondary">{label}</dt>
      <dd className={cn('tabular-nums', strong ? 'font-extrabold text-destructive' : 'font-semibold text-foreground')}>{value}</dd>
    </div>
  )
}
