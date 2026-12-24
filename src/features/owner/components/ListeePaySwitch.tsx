import { Link } from 'react-router-dom'
import { BadgeIndianRupee } from 'lucide-react'
import { Switch } from '@/components/ui/switch'
import { useOnlinePay } from '@/features/owner/availability'
import type { ListeePayBlocker, OwnerBusiness } from '@/features/owner/types'
import { ROUTES } from '@/constants/routes'
import { toast } from '@/utils/toast'
import { SettingsRow } from './SettingsRow'

/** What is still missing before customers can pay online, and where to do it. */
const MISSING: Record<ListeePayBlocker, { text: string; to?: string; cta?: string }> = {
  bank: { text: 'Add your bank account and customers can pay online.', to: ROUTES.owner.payouts, cta: 'Add bank account' },
  plan: { text: 'Your plan does not include online payment.', to: ROUTES.owner.subscription, cta: 'See plans' },
  gateway: { text: 'Online payment is not working right now. Customers can pay at the counter.' },
}

/** Listee Pay on or off: the owner's own switch, on the settings and Listee Pay pages. */
export function ListeePaySwitch({ business }: { business: OwnerBusiness }) {
  const change = useOnlinePay()
  const pay = business.listeePay
  if (!pay) return null
  const missing = pay.on && pay.blocker ? MISSING[pay.blocker] : null

  return (
    <div>
      <SettingsRow
        icon={<BadgeIndianRupee className="size-5" />}
        title="Listee Pay"
        hint={pay.on ? 'On: customers can pay you online when they order.' : 'Off: customers pay you at the counter.'}
      >
        <Switch
          checked={pay.on}
          disabled={change.isPending}
          onCheckedChange={(v) =>
            change.mutate(v, {
              onSuccess: (b) => {
                if (v && b.listeePay?.blocker) toast.info('Saved', MISSING[b.listeePay.blocker].text)
                else toast.success(v ? 'Listee Pay is on' : 'Listee Pay is off')
              },
              onError: (e) => toast.error(e.message),
            })
          }
          aria-label="Listee Pay"
        />
      </SettingsRow>
      {missing && (
        <p className="bg-warning-soft px-4 py-3 text-small font-medium text-foreground">
          {missing.text}{' '}
          {missing.to && (
            <Link to={missing.to} className="font-semibold text-primary underline">
              {missing.cta}
            </Link>
          )}
        </p>
      )}
    </div>
  )
}
