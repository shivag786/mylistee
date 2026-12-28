import { Link, useLocation } from 'react-router-dom'
import { Store, UserRound } from 'lucide-react'
import { ROUTES } from '@/constants/routes'
import { cn } from '@/utils/cn'

const SIDES = [
  { side: 'shop', label: 'Shop', to: ROUTES.ownerLogin, Icon: Store },
  { side: 'customer', label: 'Customer', to: ROUTES.login, Icon: UserRound },
] as const

/** Shop or Customer, on top of both sign-in pages: the wrong page is one tap from the right one. */
export function LoginSwitch({ active }: { active: 'shop' | 'customer' }) {
  const { state } = useLocation()
  // Where a customer was going waits under its own name while they look at the
  // shop side, so a shop owner is never sent on to a customer page.
  const customerState = active === 'customer' ? state : (state as { customer?: unknown } | null)?.customer

  return (
    <nav aria-label="Who is signing in" className="grid grid-cols-2 gap-1 rounded-[18px] bg-surface-muted p-[5px]">
      {SIDES.map(({ side, label, to, Icon }) => (
        <Link
          key={side}
          to={to}
          state={side === 'customer' ? customerState : { customer: customerState }}
          replace
          aria-current={side === active ? 'page' : undefined}
          className={cn(
            'inline-flex h-12 items-center justify-center gap-2 rounded-[14px] text-body font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40',
            side === active ? 'bg-gold text-mkt-on-gold' : 'text-text-secondary hover:text-foreground',
          )}
        >
          <Icon className="size-5" aria-hidden />
          {label}
        </Link>
      ))}
    </nav>
  )
}
