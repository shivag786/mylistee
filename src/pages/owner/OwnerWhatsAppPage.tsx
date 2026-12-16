import { useSearchParams } from 'react-router-dom'
import { MessageCircle } from 'lucide-react'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ErrorState } from '@/components/feedback/ErrorState'
import { SkeletonList } from '@/components/feedback/skeletons'
import { usePageTitle } from '@/hooks/usePageTitle'
import { WhatsAppBalancePanel } from '@/features/owner/components/WhatsAppBalancePanel'
import { WhatsAppMessagesPanel } from '@/features/owner/components/WhatsAppMessagesPanel'
import { WhatsAppOffersPanel } from '@/features/owner/components/WhatsAppOffersPanel'
import { WhatsAppReportPanel } from '@/features/owner/components/WhatsAppReportPanel'
import { WhatsAppNextVisitPanel } from '@/features/owner/components/WhatsAppNextVisitPanel'
import { rupees, useWhatsAppWallet } from '@/features/owner/whatsappWallet'

const TABS = ['balance', 'next-visit', 'messages', 'offers', 'report'] as const
type Tab = (typeof TABS)[number]

/**
 * WhatsApp for the shop: the balance that pays for bills and offers (with
 * recharge and a test to the owner's phone), every message and how far it
 * got, and offers to customers.
 */
export function OwnerWhatsAppPage() {
  usePageTitle('WhatsApp')
  const [params, setParams] = useSearchParams()
  const tab: Tab = (TABS as readonly string[]).includes(params.get('tab') ?? '') ? (params.get('tab') as Tab) : 'balance'
  const { data, isLoading, isError, refetch } = useWhatsAppWallet()

  function go(next: Tab) {
    const p = new URLSearchParams(params)
    if (next === 'balance') p.delete('tab')
    else p.set('tab', next)
    setParams(p, { replace: true })
  }

  return (
    <div className="mx-auto min-w-0 max-w-4xl space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="inline-flex items-center gap-2 text-title font-bold text-foreground">
            <MessageCircle className="size-6 text-[#25D366]" aria-hidden /> WhatsApp
          </h1>
          <p className="text-caption text-text-secondary">Bills, next-visit offers and offers on your customers’ WhatsApp, paid from your credits and WhatsApp balance.</p>
        </div>
        {data && (
          <button type="button" onClick={() => go('balance')} className="rounded-full bg-success-soft px-3 py-1.5 text-caption font-bold text-success">
            Balance {rupees(data.balance)} · {data.credits.toLocaleString('en-IN')} credits
          </button>
        )}
      </header>

      <Tabs value={tab} onValueChange={(v) => go(v as Tab)}>
        <TabsList className="w-full justify-start overflow-x-auto sm:w-auto">
          <TabsTrigger value="balance">Balance</TabsTrigger>
          <TabsTrigger value="next-visit">Next visit</TabsTrigger>
          <TabsTrigger value="messages">Messages</TabsTrigger>
          <TabsTrigger value="offers">Offers</TabsTrigger>
          <TabsTrigger value="report">Report</TabsTrigger>
        </TabsList>
        <TabsContent value="balance" className="mt-4">
          {isLoading ? <SkeletonList rows={4} /> : isError || !data ? <ErrorState onRetry={() => refetch()} /> : <WhatsAppBalancePanel wallet={data} />}
        </TabsContent>
        <TabsContent value="next-visit" className="mt-4">
          <WhatsAppNextVisitPanel onRecharge={() => go('balance')} />
        </TabsContent>
        <TabsContent value="messages" className="mt-4">
          <WhatsAppMessagesPanel />
        </TabsContent>
        <TabsContent value="offers" className="mt-4">
          {/* Open to every shop: the WhatsApp balance pays for each offer. */}
          <WhatsAppOffersPanel onRecharge={() => go('balance')} />
        </TabsContent>
        <TabsContent value="report" className="mt-4">
          <WhatsAppReportPanel />
        </TabsContent>
      </Tabs>
    </div>
  )
}
