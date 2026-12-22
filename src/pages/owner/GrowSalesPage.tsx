import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Disc3, MessageCircle, Package, Tag } from 'lucide-react'
import { Spinner } from '@/components/feedback/Spinner'
import { ErrorState } from '@/components/feedback/ErrorState'
import { SegmentedControl } from '@/components/navigation/SegmentedControl'
import { PlanUsageBanner } from '@/features/owner/components/PlanUsageBanner'
import { WhatsAppNextVisitPanel } from '@/features/owner/components/WhatsAppNextVisitPanel'
import { IdeasTab } from '@/features/owner/components/grow/IdeasTab'
import { RunningList } from '@/features/owner/components/grow/RunningList'
import { SpinTab } from '@/features/owner/components/grow/SpinTab'
import { AllPromotions } from '@/features/owner/components/grow/AllPromotions'
import { rupees } from '@/features/owner/components/grow/growTime'
import { useGrow } from '@/features/owner/hooks/useGrow'
import { usePageTitle } from '@/hooks/usePageTitle'
import { ROUTES } from '@/constants/routes'

const TABS = ['combo', 'offer', 'spin', 'whatsapp'] as const
type Tab = (typeof TABS)[number]

const TAB_LABEL: Record<Tab, { label: string; icon: typeof Package }> = {
  combo: { label: 'Combos', icon: Package },
  offer: { label: 'Offers', icon: Tag },
  spin: { label: 'Spin', icon: Disc3 },
  whatsapp: { label: 'WhatsApp', icon: MessageCircle },
}

const times = (n: number) => `${n} ${n === 1 ? 'order' : 'orders'}`

/**
 * Grow: one place to bring customers in. Each tab shows what is running (with
 * how many people used it and a Stop), then ready-made AI ideas of that sort,
 * asked per tab so a slow or failed ask never blanks the others.
 */
export function GrowSalesPage() {
  usePageTitle('Grow')
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const tab: Tab = (TABS as readonly string[]).includes(params.get('tab') ?? '')
    ? (params.get('tab') as Tab)
    : 'combo'
  const { data, isLoading, isError, refetch } = useGrow()
  const [promoFormOpen, setPromoFormOpen] = useState(false)

  function go(next: Tab) {
    const p = new URLSearchParams(params)
    if (next === 'combo') p.delete('tab')
    else p.set('tab', next)
    setParams(p, { replace: true })
  }

  const running = {
    combo: data?.combos.length ?? 0,
    offer: data?.offers.length ?? 0,
    spin: data?.spin.prizes.length ?? 0,
  }

  return (
    <div className="space-y-5">
      <header className="space-y-1">
        <h1 className="text-title font-bold text-foreground">Grow</h1>
        <p className="text-caption text-text-secondary">
          Start a combo, offer or spin in one tap. It stops on its own at the end time.
        </p>
      </header>

      <div className="-mx-1 overflow-x-auto px-1 pb-1">
        <SegmentedControl<Tab>
          ariaLabel="Grow sections"
          options={TABS.map((t) => {
            const Icon = TAB_LABEL[t].icon
            const n = t === 'whatsapp' ? 0 : running[t]
            return {
              value: t,
              label: (
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                  <Icon className="size-4" aria-hidden />
                  {TAB_LABEL[t].label}
                  {n > 0 && (
                    <span className="rounded-full bg-success px-1.5 text-small font-bold text-success-foreground">
                      {n}
                    </span>
                  )}
                </span>
              ),
            }
          })}
          value={tab}
          onChange={go}
        />
      </div>

      <motion.div
        key={tab}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
      >
        {tab === 'whatsapp' ? (
          <WhatsAppNextVisitPanel onRecharge={() => navigate(ROUTES.owner.whatsapp)} />
        ) : isLoading ? (
          <div className="flex min-h-[40dvh] items-center justify-center">
            <Spinner size={32} label="Loading" />
          </div>
        ) : isError || !data ? (
          <ErrorState onRetry={() => void refetch()} />
        ) : tab === 'spin' ? (
          <SpinTab spin={data.spin} />
        ) : tab === 'combo' ? (
          <IdeasTab
            kind="combo"
            onManual={() => navigate(ROUTES.owner.combos)}
            running={
              <RunningList
                empty="No combo running. Start one from the ideas below."
                rows={data.combos.map((c) => ({
                  type: 'combo',
                  id: c.id,
                  name: c.name,
                  sub: rupees(c.price),
                  used:
                    c.orders > 0 ? `${times(c.orders)} · ${rupees(c.revenue)}` : 'No orders yet',
                  endsAt: c.endsAt,
                }))}
              />
            }
          />
        ) : (
          <div className="space-y-8">
            <IdeasTab
              kind="offer"
              onManual={() => setPromoFormOpen(true)}
              running={
                <RunningList
                  empty="No offer running. Start one from the ideas below."
                  rows={data.offers.map((o) => ({
                    type: o.kind,
                    id: o.id,
                    name: o.name,
                    sub: o.item,
                    used:
                      o.kind === 'coupon'
                        ? `Used ${o.orders} times`
                        : o.orders > 0
                          ? times(o.orders)
                          : 'No orders yet',
                    endsAt: o.endsAt,
                    live: o.live,
                  }))}
                />
              }
            />
            <section className="space-y-3 border-t border-border pt-6">
              <h2 className="text-body-lg font-bold text-foreground">All menu offers</h2>
              <PlanUsageBanner metric="activePromotions" />
              <AllPromotions formOpen={promoFormOpen} setFormOpen={setPromoFormOpen} />
            </section>
          </div>
        )}
      </motion.div>
    </div>
  )
}
