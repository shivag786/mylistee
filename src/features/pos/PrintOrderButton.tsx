import { Printer } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/utils/cn'
import type { Order } from '@/features/owner/orderTypes'
import { usePrintOrder } from './usePrintOrder'

/** Prints an order's bill (and KOT, when switched on) on this device's printer. */
export function PrintOrderButton({ order, className, variant = 'ghost' }: { order: Order; className?: string; variant?: 'ghost' | 'outline' }) {
  const print = usePrintOrder()

  return (
    <Button size="sm" variant={variant} className={cn(className)} leftIcon={<Printer className="size-4" />} onClick={() => void print(order)}>
      Print
    </Button>
  )
}
