import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, Clock, Copy, ReceiptText, Smartphone, Store, X, type LucideIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Avatar } from '@/components/ui/avatar'
import { Logo } from '@/components/icons/Logo'
import { Spinner } from '@/components/feedback/Spinner'
import { EmptyState } from '@/components/feedback/EmptyState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { useBillPay, usePayWhen, type BillPay } from '@/features/orders/billPay'
import { qrSvg, upiPayLink } from '@/features/pos/upi'
import { formatRupees } from '@/features/wallet/coinMoney'
import { usePageTitle } from '@/hooks/usePageTitle'
import { ROUTES } from '@/constants/routes'
import { MESSAGES } from '@/constants/messages'
import { ApiError } from '@/types/api'
import { cn } from '@/utils/cn'
import { toast } from '@/utils/toast'

/**
 * listee.org/pay/{order} — opened from the cart, the orders page, or the "Pay
 * now" button of the shop's WhatsApp message by a customer who may have no
 * account. Shows the bill, a button that opens their UPI app with the amount
 * filled in, and the QR for paying from another phone. There is no "I have
 * paid" button: the shop checks its bank, marks it, and this page changes.
 */
export function BillPayPage() {
  const { id = '' } = useParams()
  const bill = useBillPay(id)
  usePageTitle(bill.data ? `Pay ${bill.data.shop.name}` : 'Pay your bill')

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <main className="mx-auto w-full max-w-md flex-1 px-4 py-6 md:max-w-4xl">
        {bill.isLoading ? (
          <div className="flex min-h-[60dvh] items-center justify-center">
            <Spinner size={32} label="Loading" />
          </div>
        ) : bill.isError && !bill.data ? (
          bill.error instanceof ApiError && bill.error.status === 404 ? (
            <EmptyState icon={<ReceiptText className="size-7" />} title="Bill not found" description="The link may be wrong. Ask the shop to send it again." />
          ) : (
            <ErrorState onRetry={() => void bill.refetch()} />
          )
        ) : bill.data ? (
          <Bill id={id} bill={bill.data} />
        ) : null}
      </main>
      <footer className="flex justify-center pb-10">
        <Link to={ROUTES.home} className="inline-flex items-center gap-1.5 text-small text-text-muted">
          <span>Powered by</span>
          <Logo size={18} showWordmark />
        </Link>
      </footer>
    </div>
  )
}

function Bill({ id, bill }: { id: string; bill: BillPay }) {
  const { isAuthenticated } = useAuth()
  // Sent here to pay: the ways to pay first, even when the shop was already told.
  const arrived = useLocation().state as { payNow?: boolean } | null
  const [paying, setPaying] = useState(Boolean(arrived?.payNow))
  const due = bill.state === 'due'
  const missing = due && bill.upiState === 'missing' && !paying
  const waiting = due && bill.upiState === 'waiting' && !paying

  return (
    <div className="space-y-4">
      {bill.demo && (
        <p className="rounded-xl bg-warning-soft px-3 py-2 text-caption font-semibold text-foreground">
          Test bill — this is what your customer sees. Pay ₹1 to check that money reaches your UPI.
        </p>
      )}
      <div className="flex items-center gap-3">
        <Avatar src={bill.shop.logo ?? undefined} name={bill.shop.name} size="lg" />
        <div className="min-w-0">
          <h1 className="truncate text-title font-bold text-foreground">{bill.shop.name}</h1>
          <p className="text-caption text-text-secondary">
            Bill #{bill.token}
            {bill.placedAt && ` · ${new Date(bill.placedAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}`}
          </p>
        </div>
      </div>

      <div className="grid items-start gap-4 md:grid-cols-2">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={bill.state === 'due' ? (waiting ? 'waiting' : missing ? 'missing' : 'pay') : bill.state}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="space-y-4 md:order-2"
          >
            {bill.state === 'paid' && (
              <Big icon={Check} tone="success" title={`Paid ${formatRupees(bill.upiPaid || bill.total)}`}>
                {bill.shop.name} has received your money. Thank you!
              </Big>
            )}
            {bill.state === 'cancelled' && (
              <Big icon={X} tone="danger" title="This order was cancelled">
                Nothing to pay.
              </Big>
            )}
            {waiting && (
              <>
                <Big icon={Clock} tone="warning" title="Waiting for the shop to confirm">
                  {formatRupees(bill.amountDue)} by UPI. The shop has your order. This page changes by itself.
                </Big>
                <Button variant="outline" fullWidth leftIcon={<Smartphone className="size-5" />} onClick={() => setPaying(true)}>
                  Not paid yet? Pay {formatRupees(bill.amountDue)}
                </Button>
              </>
            )}
            {missing && (
              <>
                <Big icon={X} tone="danger" title={`The shop could not find ${formatRupees(bill.amountDue)}`}>
                  If money left your account, show the payment screen at the counter. Do not pay twice.
                </Big>
                <Button fullWidth leftIcon={<Smartphone className="size-5" />} onClick={() => setPaying(true)}>
                  Pay {formatRupees(bill.amountDue)} now
                </Button>
                <p className="text-center text-small text-text-muted">Already paid? The shop can still mark it received after seeing your screen.</p>
              </>
            )}
            {due && !waiting && !missing && bill.upi && <PayNow id={id} bill={bill} upi={bill.upi} chosen={paying} onOpened={() => setPaying(false)} />}
            {due && !bill.upi && (
              <Card padding="md" className="text-center text-caption text-text-secondary">
                Please pay {formatRupees(bill.amountDue)} at the shop.
              </Card>
            )}
          </motion.div>
        </AnimatePresence>

        <div className="space-y-4 md:order-1">
          <Card padding="md" className="space-y-3">
            <ul className="space-y-1.5 text-caption">
              {bill.items.map((item, i) => (
                <li key={i} className="flex gap-2">
                  <span className="min-w-0 flex-1 truncate">
                    {item.quantity} × {item.name}
                  </span>
                  <span className="font-semibold tabular-nums">{formatRupees(item.total)}</span>
                </li>
              ))}
            </ul>
            <div className="flex items-baseline justify-between border-t border-border pt-3">
              <span className="text-body font-semibold">Total</span>
              <span className="text-title font-extrabold tabular-nums">{formatRupees(bill.total)}</span>
            </div>
          </Card>
          {isAuthenticated && !bill.demo && (
            <Button asChild variant="outline" size="md" fullWidth>
              <Link to={ROUTES.orders}>
                <ReceiptText className="size-4" aria-hidden /> See your orders
              </Link>
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}

const TONE = {
  success: 'bg-success-soft text-success',
  warning: 'bg-warning-soft text-warning',
  danger: 'bg-destructive-soft text-destructive',
}

/** One big sign and what it means. */
function Big({ icon: Icon, tone, title, children }: { icon: LucideIcon; tone: keyof typeof TONE; title: string; children: ReactNode }) {
  return (
    <Card padding="lg" className="flex flex-col items-center gap-3 text-center" role="status">
      <motion.span
        initial={{ scale: 0.6 }}
        animate={{ scale: 1 }}
        transition={{ type: 'spring', stiffness: 380, damping: 18 }}
        className={cn('grid size-20 place-items-center rounded-full', TONE[tone])}
      >
        <Icon className="size-10" aria-hidden />
      </motion.span>
      <h2 className="text-title font-extrabold text-foreground">{title}</h2>
      <p className="text-body text-text-secondary">{children}</p>
    </Card>
  )
}

function PayNow({
  id,
  bill,
  upi,
  chosen,
  onOpened,
}: {
  id: string
  bill: BillPay
  upi: { id: string; name: string }
  /** The customer tapped "Pay now" to get here, so the shop is told even if they scan the QR. */
  chosen: boolean
  onOpened: () => void
}) {
  const navigate = useNavigate()
  const { isAuthenticated } = useAuth()
  const when = usePayWhen(id)
  const link = useMemo(
    () => upiPayLink({ vpa: upi.id, name: upi.name, withAmount: true }, bill.amountDue, `Bill ${bill.token}`),
    [upi, bill.amountDue, bill.token],
  )
  const qr = useMemo(() => `data:image/svg+xml;utf8,${encodeURIComponent(qrSvg(link, 260))}`, [link])

  const { mutate } = when
  const tellShop = chosen && Boolean(bill.upiCheck) && !bill.demo && bill.upiState !== 'waiting'
  useEffect(() => {
    if (tellShop) mutate('now')
    // Once, on the way in: "Pay later instead" must not be undone by it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /** The shop is asked to look at its bank; opening the app never waits for that. */
  function told() {
    if (!bill.upiCheck || bill.demo) return
    when.mutate('now', { onSuccess: onOpened })
  }

  function copy() {
    navigator.clipboard.writeText(upi.id).then(
      () => toast.success('UPI ID copied'),
      () => toast.info(upi.id),
    )
  }

  return (
    <Card padding="md" className="space-y-4 text-center">
      <p className="text-caption text-text-secondary">Pay {bill.shop.name}</p>
      <p className="-mt-3 text-display font-extrabold tabular-nums">{formatRupees(bill.amountDue)}</p>
      <a
        href={link}
        onClick={told}
        className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-primary px-3 text-body font-extrabold text-primary-foreground shadow-soft active:scale-[0.98]"
      >
        <Smartphone className="size-5 shrink-0" aria-hidden /> Open GPay, PhonePe or Paytm
      </a>
      <div className="space-y-2 border-t border-border pt-4">
        <p className="text-caption font-semibold">or scan from another phone</p>
        <img src={qr} loading="lazy" alt={`UPI QR to pay ${formatRupees(bill.amountDue)} to ${upi.name}`} className="mx-auto size-52 rounded-xl border border-border bg-white p-2" />
      </div>
      <div className="flex items-center gap-2 rounded-xl bg-surface-muted py-1.5 pl-3 pr-1.5 text-left">
        <span className="min-w-0 flex-1">
          <span className="block truncate text-caption font-bold text-foreground">{upi.id}</span>
          <span className="block truncate text-small text-text-secondary">{upi.name}</span>
        </span>
        <Button size="sm" variant="outline" leftIcon={<Copy className="size-4" />} onClick={copy}>
          Copy UPI ID
        </Button>
      </div>
      <p className="flex items-start gap-2 rounded-xl bg-info-soft px-3 py-2.5 text-left text-caption text-foreground">
        <Store className="mt-0.5 size-4 shrink-0 text-info" aria-hidden />
        {bill.upiCheck
          ? `Paid? You need not tap anything. ${bill.shop.name} checks its bank and marks your bill paid.`
          : 'After paying, show the payment to the shop. They mark the bill paid.'}
      </p>
      {bill.upiCheck && bill.upiState !== 'missing' && (
        <button
          type="button"
          disabled={when.isPending}
          onClick={() =>
            when.mutate('later', {
              onSuccess: () => {
                toast.success('Pay later', 'Pay at the shop, or here before your bill is closed.')
                if (isAuthenticated) navigate(ROUTES.orders, { replace: true })
              },
              onError: (e) => toast.error(e instanceof ApiError ? e.message : MESSAGES.errors.generic),
            })
          }
          className="min-h-11 w-full text-caption font-semibold text-primary underline"
        >
          Pay later instead
        </button>
      )}
    </Card>
  )
}
