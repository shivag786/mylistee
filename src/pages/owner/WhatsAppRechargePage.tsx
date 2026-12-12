import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { CheckCircle2, MessageCircle, ReceiptText } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Logo } from '@/components/icons/Logo'
import { Spinner } from '@/components/feedback/Spinner'
import { EmptyState } from '@/components/feedback/EmptyState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { apiClient } from '@/services/apiClient'
import { usePageTitle } from '@/hooks/usePageTitle'
import { ApiError } from '@/types/api'
import { toast } from '@/utils/toast'
import { payWithRazorpay, rupees, verifyBody, type RechargeSession } from '@/features/owner/whatsappWallet'

/**
 * listee.org/recharge/{payment} — the vendor app opens this in the browser
 * to pay for a WhatsApp recharge it started. Razorpay Checkout for exactly
 * that order; the server adds the balance only after Razorpay's signature
 * checks out. No sign-in needed.
 */
export function WhatsAppRechargePage() {
  usePageTitle('WhatsApp recharge')
  const { id = '' } = useParams()
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState<number | null>(null)
  const q = useQuery({
    queryKey: ['wa-recharge', id],
    queryFn: () => apiClient.get<RechargeSession>(`recharge/${id}`, { auth: false }),
    enabled: Boolean(id),
    retry: (count, err) => !(err instanceof ApiError && err.status === 404) && count < 2,
  })

  async function pay(session: RechargeSession) {
    setBusy(true)
    try {
      const res = await payWithRazorpay(session)
      if (!res) return
      const out = await apiClient.post<{ credited: number; balance: number }>(`recharge/${id}/verify`, verifyBody(res), { auth: false })
      setDone(out.balance)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'The payment could not be completed.')
    } finally {
      setBusy(false)
    }
  }

  const paid = done !== null || q.data?.status === 'captured'

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <main className="mx-auto w-full max-w-md flex-1 px-4 py-8">
        {q.isLoading ? (
          <div className="flex min-h-[60dvh] items-center justify-center">
            <Spinner size={32} label="Loading" />
          </div>
        ) : q.isError ? (
          q.error instanceof ApiError && q.error.status === 404 ? (
            <EmptyState icon={<ReceiptText className="size-7" />} title="Recharge not found" description="Start the recharge again from the Listee Business app." />
          ) : (
            <ErrorState onRetry={() => void q.refetch()} />
          )
        ) : q.data ? (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <span className="flex size-12 items-center justify-center rounded-2xl bg-[#25D366]/15">
                <MessageCircle className="size-6 text-[#25D366]" aria-hidden />
              </span>
              <div>
                <h1 className="text-title font-bold text-foreground">WhatsApp recharge</h1>
                <p className="text-caption text-text-secondary">{q.data.shop}</p>
              </div>
            </div>

            <Card padding="md" className="space-y-1 text-center">
              <p className="text-caption text-text-secondary">{q.data.pack}</p>
              <p className="text-display font-extrabold text-foreground">{rupees(q.data.credit)}</p>
              <p className="text-caption text-text-secondary">WhatsApp balance for {rupees(q.data.amountDisplay)}</p>
            </Card>

            {paid ? (
              <Card padding="md" className="flex items-start gap-3 bg-success-soft">
                <CheckCircle2 className="mt-0.5 size-7 shrink-0 text-success" aria-hidden />
                <div>
                  <p className="text-body font-semibold text-foreground">Recharge done</p>
                  <p className="text-caption text-text-secondary">
                    {done !== null || q.data.balance != null ? `Your WhatsApp balance is ${rupees(done ?? q.data.balance ?? 0)}. ` : ''}
                    Go back to the Listee Business app.
                  </p>
                </div>
              </Card>
            ) : (
              <Button className="w-full" size="lg" isLoading={busy} onClick={() => void pay(q.data)}>
                Pay {rupees(q.data.amountDisplay)}
              </Button>
            )}
          </div>
        ) : null}
      </main>
      <footer className="flex justify-center pb-10">
        <span className="inline-flex items-center gap-1.5 text-small text-text-muted">
          <span>Secured by Razorpay ·</span>
          <Logo size={18} showWordmark />
        </span>
      </footer>
    </div>
  )
}
