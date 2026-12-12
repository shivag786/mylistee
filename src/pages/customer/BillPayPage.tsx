import { useMemo } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { CheckCircle2, ReceiptText, Smartphone, XCircle } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Avatar } from '@/components/ui/avatar'
import { Logo } from '@/components/icons/Logo'
import { Spinner } from '@/components/feedback/Spinner'
import { EmptyState } from '@/components/feedback/EmptyState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { apiClient } from '@/services/apiClient'
import { qrSvg, upiPayLink } from '@/features/pos/upi'
import { usePageTitle } from '@/hooks/usePageTitle'
import { ROUTES } from '@/constants/routes'
import { ApiError } from '@/types/api'

interface BillPay {
  shop: { name: string; slug: string | null; logo: string | null }
  token: string
  placedAt: string | null
  total: number
  amountDue: number
  state: 'due' | 'paid' | 'cancelled'
  items: { name: string; quantity: number; total: number }[]
  upi: { id: string; name: string } | null
  /** The shop's own ₹1 test bill. */
  demo?: boolean
}

const rupees = (n: number) => `₹${n % 1 === 0 ? n : n.toFixed(2)}`

/**
 * listee.org/pay/{order} — opened from the "Pay now" button of the shop's
 * WhatsApp payment message by a customer who may have no account. Shows the
 * bill, a button that opens their UPI app with the amount filled in, and the
 * QR for paying from another phone. The shop marks the order paid when the
 * money arrives.
 */
export function BillPayPage() {
  const { id = '' } = useParams()
  const bill = useQuery({
    queryKey: ['bill-pay', id],
    queryFn: () => apiClient.get<BillPay>(`pay/${id}`, { auth: false }),
    enabled: Boolean(id),
    retry: (count, err) => !(err instanceof ApiError && err.status === 404) && count < 2,
  })
  usePageTitle(bill.data ? `Pay ${bill.data.shop.name}` : 'Pay your bill')

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <main className="mx-auto w-full max-w-md flex-1 px-4 py-6">
        {bill.isLoading ? (
          <div className="flex min-h-[60dvh] items-center justify-center">
            <Spinner size={32} label="Loading" />
          </div>
        ) : bill.isError ? (
          bill.error instanceof ApiError && bill.error.status === 404 ? (
            <EmptyState icon={<ReceiptText className="size-7" />} title="Bill not found" description="The link may be wrong. Ask the shop to send it again." />
          ) : (
            <ErrorState onRetry={() => void bill.refetch()} />
          )
        ) : bill.data ? (
          <Bill bill={bill.data} />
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

function Bill({ bill }: { bill: BillPay }) {
  const link = useMemo(
    () => (bill.upi ? upiPayLink({ vpa: bill.upi.id, name: bill.upi.name, withAmount: true }, bill.amountDue, `Bill ${bill.token}`) : null),
    [bill],
  )
  const qr = useMemo(() => (link ? `data:image/svg+xml;utf8,${encodeURIComponent(qrSvg(link, 260))}` : null), [link])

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

      <Card padding="md" className="space-y-3">
        <ul className="space-y-1.5 text-caption">
          {bill.items.map((item, i) => (
            <li key={i} className="flex gap-2">
              <span className="min-w-0 flex-1 truncate">
                {item.quantity} × {item.name}
              </span>
              <span className="font-semibold tabular-nums">{rupees(item.total)}</span>
            </li>
          ))}
        </ul>
        <div className="flex items-baseline justify-between border-t border-border pt-3">
          <span className="text-body font-semibold">Total</span>
          <span className="text-title font-extrabold tabular-nums">{rupees(bill.total)}</span>
        </div>
      </Card>

      {bill.state === 'paid' && (
        <Card padding="md" className="flex items-center gap-3 bg-success-soft">
          <CheckCircle2 className="size-7 shrink-0 text-success" aria-hidden />
          <p className="text-body font-semibold text-foreground">This bill is paid. Thank you!</p>
        </Card>
      )}
      {bill.state === 'cancelled' && (
        <Card padding="md" className="flex items-center gap-3">
          <XCircle className="size-7 shrink-0 text-destructive" aria-hidden />
          <p className="text-body font-semibold text-foreground">This order was cancelled. Nothing to pay.</p>
        </Card>
      )}

      {bill.state === 'due' && link && bill.upi && (
        <Card padding="md" className="space-y-4 text-center">
          <p className="text-caption text-text-secondary">To pay</p>
          <p className="-mt-3 text-display font-extrabold tabular-nums">{rupees(bill.amountDue)}</p>
          <a
            href={link}
            className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-primary text-body font-extrabold text-primary-foreground shadow-soft active:scale-[0.98]"
          >
            <Smartphone className="size-5" aria-hidden /> Pay with UPI app
          </a>
          <p className="text-small text-text-secondary">Opens GPay, PhonePe, Paytm or your bank app with the amount filled in.</p>
          {qr && (
            <div className="space-y-1 border-t border-border pt-4">
              <p className="text-caption font-semibold">Or scan from another phone</p>
              <img src={qr} alt={`UPI QR to pay ${rupees(bill.amountDue)} to ${bill.upi.name}`} className="mx-auto size-56 rounded-xl border border-border bg-white p-2" />
              <p className="text-small text-text-secondary">
                {bill.upi.name} · {bill.upi.id}
              </p>
            </div>
          )}
          <p className="text-small text-text-muted">After paying, show the payment to the shop. They mark the bill paid.</p>
        </Card>
      )}

      {bill.state === 'due' && !bill.upi && (
        <Card padding="md" className="text-center text-caption text-text-secondary">
          Please pay {rupees(bill.amountDue)} at the shop.
        </Card>
      )}
    </div>
  )
}
