import { cn } from '@/utils/cn'
import type { PaymentCosts } from './payoutService'

const inr = (n: number) => `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`

/** Admin tables: transaction charge, settlement charge and Listee's part of one payment. */
export function CostCells({ costs, className }: { costs?: PaymentCosts | null; className?: string }) {
  const cell = cn('whitespace-nowrap text-right tabular-nums', className)
  if (!costs) {
    return (
      <>
        <td className={cell}>—</td>
        <td className={cell}>—</td>
        <td className={cell}>—</td>
      </>
    )
  }
  const about = costs.estimated ? '≈ ' : ''
  const title = costs.estimated ? 'Worked out from the rates until Razorpay reports the real charge' : undefined
  return (
    <>
      <td className={cell} title={title}>{about}{inr(costs.gateway)}</td>
      <td className={cell} title={title}>{costs.settlement > 0 ? `${about}${inr(costs.settlement)}` : '—'}</td>
      <td className={cn(cell, 'font-bold', costs.listee < 0 ? 'text-rose-700' : 'text-emerald-700')} title={title}>
        {about}{inr(costs.listee)}
      </td>
    </>
  )
}
