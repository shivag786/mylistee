import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Utensils, X } from 'lucide-react'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { ROUTES } from '@/constants/routes'
import { useLoadedBusiness } from '@/features/businesses/hooks/usePublicBusiness'
import { cartCount, useCart } from '@/features/orders/cartStore'
import { cn } from '@/utils/cn'

export interface MenuJumpEntry {
  /** Element id to scroll to. */
  id: string
  label: string
  count: number
}

/**
 * The floating Menu button: lists the sections and takes the customer to one.
 * Last child of the menu, it stays above the tabs and the cart bar while the
 * menu is on screen.
 */
export function MenuJump({ entries, cakeSlug }: { entries: MenuJumpEntry[]; cakeSlug?: string }) {
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()
  const current = useCart()
  const hasCart = cartCount(current) > 0
  // The bar is taller while it shows how far the bill discount is.
  const hasGoal = (useLoadedBusiness(current?.businessSlug ?? '')?.perks?.billDiscount?.minBill ?? 0) > 0
  if (entries.length + (cakeSlug ? 1 : 0) < 2) return null

  return (
    <div
      className={cn(
        'pointer-events-none sticky z-20 flex justify-end lg:bottom-6',
        hasCart
          ? hasGoal
            ? 'bottom-[calc(14.25rem+env(safe-area-inset-bottom))]'
            : 'bottom-[calc(10.5rem+env(safe-area-inset-bottom))]'
          : 'bottom-[calc(5.5rem+env(safe-area-inset-bottom))]',
      )}
    >
      <DropdownMenu open={open} onOpenChange={setOpen} modal={false}>
        <DropdownMenuTrigger className="pointer-events-auto inline-flex h-12 items-center gap-2 rounded-full bg-stone-900 px-5 text-caption font-extrabold text-white shadow-floating outline-none focus-visible:ring-2 focus-visible:ring-primary">
          {open ? <X className="size-4.5" aria-hidden /> : <Utensils className="size-4.5" aria-hidden />}
          {open ? 'Band karo' : 'Menu'}
        </DropdownMenuTrigger>
        <DropdownMenuContent
          side="top"
          align="end"
          sideOffset={10}
          // Going back to the button would undo the scroll to the section.
          onCloseAutoFocus={(e) => e.preventDefault()}
          className="max-h-[50dvh] w-64 overflow-y-auto rounded-2xl p-1.5"
        >
          {cakeSlug && (
            <DropdownMenuItem onSelect={() => navigate(ROUTES.cakeBuilder(cakeSlug))} className="h-11 justify-between rounded-xl bg-pink-50 px-3 font-extrabold text-pink-900 focus:bg-pink-100 focus:text-pink-900">
              Custom cake <span className="text-small">Banao</span>
            </DropdownMenuItem>
          )}
          {entries.map((entry) => (
            <DropdownMenuItem
              key={entry.id}
              onSelect={() => document.getElementById(entry.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
              className="min-h-11 justify-between gap-3 rounded-xl px-3 font-semibold"
            >
              <span className="min-w-0">{entry.label}</span>
              <span className="text-small text-text-secondary">{entry.count}</span>
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
