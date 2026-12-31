import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Lock } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { ROUTES } from '@/constants/routes'
import { useOnlinePay } from '@/features/owner/availability'
import { formatRupees } from '@/features/wallet/coinMoney'
import { toast } from '@/utils/toast'
import { usePayWays } from '../payWays'
import type { OwnerBusiness } from '../types'

/** A usual cafe bill, to show the fee in rupees. */
const SAMPLE_BILL = 240

/** Listee Pay against the shop's own UPI, both sides told straight, for a shop that has it off. */
export function WhyListeePay({ business }: { business: OwnerBusiness }) {
  const ways = usePayWays()
  const turnOn = useOnlinePay()
  const fee = ways.data?.listeePay.feePercent
  const pay = business.listeePay
  if (fee === undefined || !pay || pay.blocker === 'gateway') return null
  const cut = Math.round(SAMPLE_BILL * fee) / 100
  const rows: [string, string, string][] = [
    ['Who checks', 'You, every bill', 'Checked by itself'],
    ['Fake screenshot', 'Can fool staff', 'Cannot mark it paid'],
    ['Rush hour', '1 tap a bill', 'No taps'],
    ['Reaches bank', 'At once', 'Later, you see the status'],
    ['Fee', 'None', `${fee}%`],
  ]

  return (
    <motion.section id="why" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
      <Card padding="md" className="grid gap-5 lg:grid-cols-[1.4fr_1fr] lg:items-center">
        <div className="space-y-3">
          <div>
            <h2 className="text-title font-extrabold text-foreground">Stop checking your bank for every bill</h2>
            <p className="text-body text-text-secondary">With Listee Pay a bill turns paid only when the money is really paid.</p>
          </div>
          <table className="w-full table-fixed text-left text-caption">
            <thead>
              <tr className="border-b border-border">
                <td />
                <th scope="col" className="py-2 pr-2 font-bold text-text-secondary">My own UPI</th>
                <th scope="col" className="py-2 font-bold text-primary">Listee Pay</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map(([what, own, listee]) => (
                <tr key={what}>
                  <th scope="row" className="py-2.5 pr-2 font-semibold text-foreground">{what}</th>
                  <td className="py-2.5 pr-2 text-text-secondary">{own}</td>
                  <td className="py-2.5 font-semibold text-foreground">{listee}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="space-y-3">
          <div className="space-y-1.5 rounded-2xl bg-surface-muted p-4">
            <p className="font-bold text-foreground">On a {formatRupees(SAMPLE_BILL)} bill</p>
            <p className="flex justify-between text-caption text-text-secondary">
              <span>Listee Pay fee, {fee}%</span> <span className="tabular-nums">− {formatRupees(cut)}</span>
            </p>
            <p className="flex justify-between text-body-lg font-extrabold text-foreground">
              <span>You get</span> <span className="tabular-nums">{formatRupees(SAMPLE_BILL - cut)}</span>
            </p>
          </div>
          {pay.on && pay.blocker === 'bank' ? (
            <Button asChild fullWidth>
              <Link to={ROUTES.owner.payouts}>Add your bank account</Link>
            </Button>
          ) : pay.on && pay.blocker === 'plan' ? (
            <Button asChild fullWidth>
              <Link to={ROUTES.owner.subscription}>See plans</Link>
            </Button>
          ) : (
            <Button
              fullWidth
              leftIcon={<Lock className="size-5" />}
              isLoading={turnOn.isPending}
              onClick={() => turnOn.mutate(true, { onSuccess: () => toast.success('Listee Pay is on'), onError: (e) => toast.error(e.message) })}
            >
              Turn on Listee Pay
            </Button>
          )}
          <p className="text-center text-small text-text-muted">Turn it off any day. Your own UPI can stay on too.</p>
        </div>
      </Card>
    </motion.section>
  )
}
