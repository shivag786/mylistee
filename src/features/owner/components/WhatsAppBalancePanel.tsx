import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, ArrowDownLeft, ArrowUpRight, BadgeIndianRupee, CheckCheck, Gift, MessageCircle, Send, Settings2, Smartphone, Wallet } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { apiClient } from '@/services/apiClient'
import { ROUTES } from '@/constants/routes'
import { toast } from '@/utils/toast'
import { cn } from '@/utils/cn'
import { errorText, PAY_MESSAGE_KEY } from '../payMessage'
import { payWithRazorpay, rupees, verifyBody, WALLET_KEY, type RechargeSession, type WhatsAppPack, type WhatsAppWallet } from '../whatsappWallet'

const MODE_LABEL = { off: 'Off', button: 'When you tap', auto: 'By itself at the final bill' } as const

/**
 * The shop's WhatsApp balance: how much is left and what it buys, recharge
 * packs, a test bill to the owner's own mobile, and every rupee in and out.
 */
export function WhatsAppBalancePanel({ wallet }: { wallet: WhatsAppWallet }) {
  const qc = useQueryClient()
  const [buying, setBuying] = useState<string | null>(null)
  const [testing, setTesting] = useState(false)
  const low = wallet.shopPays && wallet.credits < 20 && wallet.balance < wallet.prices.utility * 20

  function refresh() {
    void qc.invalidateQueries({ queryKey: WALLET_KEY })
    void qc.invalidateQueries({ queryKey: PAY_MESSAGE_KEY })
    void qc.invalidateQueries({ queryKey: ['owner', 'whatsapp-messages'] })
  }

  async function buy(pack: WhatsAppPack) {
    setBuying(pack.id)
    try {
      const session = await apiClient.post<RechargeSession>('business/whatsapp/wallet/checkout', { packId: pack.id })
      const res = await payWithRazorpay(session)
      if (!res) return
      const out = await apiClient.post<{ credited: number; balance: number; creditsAdded?: number; credits?: number }>('business/whatsapp/wallet/verify', verifyBody(res))
      if (pack.kind === 'utility') toast.success(`${(out.creditsAdded || pack.credits || 0).toLocaleString('en-IN')} credits added`, `You now have ${(out.credits ?? 0).toLocaleString('en-IN')} WhatsApp credits`)
      else toast.success(`${rupees(out.credited || pack.credit)} added`, `WhatsApp balance is now ${rupees(out.balance)}`)
      refresh()
    } catch (err) {
      toast.error(errorText(err))
    } finally {
      setBuying(null)
    }
  }

  async function test() {
    setTesting(true)
    try {
      await apiClient.post('business/whatsapp/test')
      toast.success('Test sent — check your WhatsApp', wallet.bill.upiReady ? 'Tap Pay now to see your ₹1 sample bill with your UPI.' : undefined)
      refresh()
    } catch (err) {
      toast.error(errorText(err))
    } finally {
      setTesting(false)
    }
  }

  return (
    <div className="space-y-4">
      {/* Balance */}
      <Card padding="none" className="overflow-hidden">
        <div className="bg-gradient-to-br from-[#128C7E] to-[#25D366] p-5 text-white">
          <p className="flex items-center gap-2 text-caption font-semibold text-white/85">
            <Wallet className="size-4" aria-hidden /> WhatsApp balance
          </p>
          <div className="mt-1 flex flex-wrap items-end gap-x-6 gap-y-2">
            <p className="text-[2.5rem] font-extrabold leading-none tracking-tight">{rupees(wallet.balance)}</p>
            <p className="pb-1 text-title font-extrabold leading-none">
              {wallet.credits.toLocaleString('en-IN')} <span className="text-caption font-semibold text-white/85">utility credits</span>
            </p>
          </div>
          <p className="mt-2 text-caption text-white/90">
            You can send <b>{wallet.messagesLeft.utility.toLocaleString('en-IN')}</b> automatic bill / next-visit messages · or {wallet.messagesLeft.marketing.toLocaleString('en-IN')} offers
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button size="sm" className="bg-white text-[#128C7E] hover:bg-white/90" leftIcon={<BadgeIndianRupee className="size-4" />} onClick={() => document.getElementById('wa-packs')?.scrollIntoView({ behavior: 'smooth' })}>
              Recharge
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="border-white/60 bg-transparent text-white hover:bg-white/10"
              leftIcon={<Send className="size-4" />}
              onClick={() => void test()}
              isLoading={testing}
              disabled={!wallet.testPhone}
            >
              Send me a test
            </Button>
          </div>
        </div>
        {low && (
          <p className="flex items-start gap-2 bg-warning-soft px-5 py-2.5 text-caption font-medium text-foreground">
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
            {wallet.messagesLeft.utility < 1 ? 'No credits and no balance — bills and next-visit messages will not go on WhatsApp until you recharge.' : 'Credits are running low. Recharge so bills keep going.'}
          </p>
        )}
        {!wallet.active && (
          <p className="bg-surface-muted px-5 py-2.5 text-caption text-text-secondary">WhatsApp is being switched on by Listee. Your balance is safe and waits for it.</p>
        )}
      </Card>

      {/* Prices */}
      <Card padding="md" className="space-y-3">
        <h2 className="text-body font-semibold text-foreground">What one message costs</h2>
        <div className="grid gap-2 sm:grid-cols-2">
          <PriceTile
            icon={<MessageCircle className="size-5 text-[#25D366]" aria-hidden />}
            title="Bill / next-visit message"
            sub={`1 credit each, or ${rupees(wallet.prices.utility)} from the balance when credits run out`}
            price={wallet.prices.utility}
          />
          <PriceTile icon={<Gift className="size-5 text-secondary" aria-hidden />} title="Offer" sub="Your offer to customers who agreed" price={wallet.prices.marketing} />
        </div>
        <p className="text-small text-text-muted">Taken only when a message goes. If WhatsApp can’t deliver it, the credit or money comes back.</p>
      </Card>

      {/* Packs */}
      <section id="wa-packs" className="scroll-mt-4 space-y-2">
        <h2 className="text-body font-semibold text-foreground">Recharge</h2>
        {wallet.packs.length === 0 ? (
          <Card padding="md" className="text-caption text-text-secondary">Recharge packs are coming soon.</Card>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {wallet.packs.map((p) => (
              <Card key={p.id} padding="md" className={cn('relative flex flex-col gap-3', p.tag && 'border-[#25D366] ring-1 ring-[#25D366]')}>
                {p.tag && <Badge tone="success" className="absolute right-3 top-3">{p.tag}</Badge>}
                {p.kind === 'utility' ? (
                  <>
                    <div>
                      <p className="text-caption font-semibold text-text-secondary">{p.name}</p>
                      <p className="text-title font-extrabold text-foreground">{(p.credits ?? 0).toLocaleString('en-IN')} credits</p>
                      <p className="text-small text-text-muted">
                        for {rupees(p.price)}
                        {p.perMessage !== null && <span> · {rupees(p.perMessage)} a message</span>}
                      </p>
                    </div>
                    <ul className="space-y-1 text-small text-text-secondary">
                      <li>{(p.credits ?? 0).toLocaleString('en-IN')} bills / next-visit messages</li>
                      <li>Utility messages only (not offers)</li>
                    </ul>
                  </>
                ) : (
                  <>
                    <div>
                      <p className="text-caption font-semibold text-text-secondary">{p.name}</p>
                      <p className="text-title font-extrabold text-foreground">{rupees(p.credit)}</p>
                      <p className="text-small text-text-muted">
                        balance for {rupees(p.price)}
                        {p.bonus > 0 && <span className="font-semibold text-success"> · {rupees(p.bonus)} extra</span>}
                      </p>
                    </div>
                    <ul className="space-y-1 text-small text-text-secondary">
                      {p.billMessages !== null && <li>≈ {p.billMessages.toLocaleString('en-IN')} bills on WhatsApp</li>}
                      {p.offerMessages !== null && <li>or ≈ {p.offerMessages.toLocaleString('en-IN')} offers</li>}
                    </ul>
                  </>
                )}
                <Button
                  className="mt-auto w-full"
                  onClick={() => void buy(p)}
                  isLoading={buying === p.id}
                  disabled={!wallet.paymentsLive || (buying !== null && buying !== p.id)}
                >
                  Pay {rupees(p.price)}
                </Button>
              </Card>
            ))}
          </div>
        )}
        {!wallet.paymentsLive && wallet.packs.length > 0 && <p className="text-small text-text-muted">Online payment is not available right now. Please try later.</p>}
      </section>

      {/* Test + bill setting */}
      <div className="grid gap-3 md:grid-cols-2">
        <Card padding="md" className="space-y-2">
          <h2 className="flex items-center gap-2 text-body font-semibold text-foreground">
            <Smartphone className="size-5 text-text-secondary" aria-hidden /> Try it on your phone
          </h2>
          <p className="text-caption text-text-secondary">
            {wallet.testPhone ? (
              <>
                A test bill goes to your mobile <b className="text-foreground">{wallet.testPhone}</b> for {rupees(wallet.prices.utility)}.{' '}
                {wallet.bill.upiReady ? 'Its Pay now opens a ₹1 sample bill with your own UPI — pay it to check.' : 'Add your UPI ID to test Pay now too.'}
              </>
            ) : (
              'Add your mobile number to your profile to get a test.'
            )}
          </p>
          <Button size="sm" variant="outline" leftIcon={<Send className="size-4" />} onClick={() => void test()} isLoading={testing} disabled={!wallet.testPhone}>
            Send me a test
          </Button>
        </Card>
        <Card padding="md" className="space-y-2">
          <h2 className="flex items-center gap-2 text-body font-semibold text-foreground">
            <Settings2 className="size-5 text-text-secondary" aria-hidden /> Final bill
          </h2>
          <ul className="space-y-1 text-caption text-text-secondary">
            <li>
              Print the bill: <b className="text-foreground">{wallet.bill.billPrint ? 'On' : 'Off'}</b>
            </li>
            <li>
              Bill on WhatsApp: <b className="text-foreground">{MODE_LABEL[wallet.bill.mode]}</b>
            </li>
            {!wallet.bill.upiReady && <li className="text-warning">No UPI ID yet — Pay now is off until you add one.</li>}
          </ul>
          <Link to={ROUTES.owner.settings} className="inline-block text-caption font-semibold text-primary underline-offset-2 hover:underline">
            Change in Settings → Orders & payment
          </Link>
        </Card>
      </div>

      {/* This month */}
      <Card padding="md" className="space-y-3">
        <h2 className="text-body font-semibold text-foreground">This month</h2>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          <Tile label="Sent" value={wallet.month.sent} />
          <Tile label="Delivered" value={wallet.month.delivered} />
          <Tile label="Read" value={wallet.month.read} icon={<CheckCheck className="size-3.5 text-[#34B7F1]" aria-hidden />} />
          <Tile label="Not sent" value={wallet.month.failed} tone={wallet.month.failed > 0 ? 'danger' : undefined} />
          <Tile label="Spent" value={rupees(wallet.month.spent)} />
        </div>
      </Card>

      {/* History */}
      {wallet.entries.length > 0 && (
        <Card padding="none">
          <h2 className="border-b border-border px-4 py-3 text-body font-semibold text-foreground">Balance history</h2>
          <ul className="divide-y divide-border">
            {wallet.entries.map((e, i) => (
              <li key={i} className="flex items-center gap-3 px-4 py-2.5">
                <span className={cn('flex size-8 shrink-0 items-center justify-center rounded-full', e.amount >= 0 ? 'bg-success-soft text-success' : 'bg-surface-muted text-text-secondary')}>
                  {e.amount >= 0 ? <ArrowDownLeft className="size-4" aria-hidden /> : <ArrowUpRight className="size-4" aria-hidden />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-caption font-semibold text-foreground">{e.label}</p>
                  <p className="truncate text-small text-text-muted">
                    {e.note ?? ''}
                    {e.at && `${e.note ? ' · ' : ''}${new Date(e.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}`}
                  </p>
                </div>
                <div className="text-right">
                  <p className={cn('text-caption font-bold', e.amount >= 0 ? 'text-success' : 'text-foreground')}>
                    {e.amount >= 0 ? '+' : '−'}
                    {e.unit === 'credit' ? `${Math.abs(e.amount)} credit${Math.abs(e.amount) === 1 ? '' : 's'}` : rupees(Math.abs(e.amount))}
                  </p>
                  <p className="text-[11px] text-text-muted">{e.unit === 'credit' ? `${e.balanceAfter} credits left` : rupees(e.balanceAfter)}</p>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  )
}

function PriceTile({ icon, title, sub, price }: { icon: React.ReactNode; title: string; sub: string; price: number }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-border p-3">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-surface-muted">{icon}</span>
      <div className="min-w-0 flex-1">
        <p className="text-caption font-semibold text-foreground">{title}</p>
        <p className="text-small text-text-muted">{sub}</p>
      </div>
      <p className="text-body font-extrabold text-foreground">
        {rupees(price)}
        <span className="block text-right text-[11px] font-medium text-text-muted">each</span>
      </p>
    </div>
  )
}

function Tile({ label, value, icon, tone }: { label: string; value: string | number; icon?: React.ReactNode; tone?: 'danger' }) {
  return (
    <div className="rounded-xl bg-surface-muted px-3 py-2.5">
      <p className={cn('flex items-center gap-1 text-body font-bold', tone === 'danger' ? 'text-destructive' : 'text-foreground')}>
        {value} {icon}
      </p>
      <p className="text-small text-text-secondary">{label}</p>
    </div>
  )
}
