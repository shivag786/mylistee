import { useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ChevronDown, ChevronRight, Store, UserRound, Users, X } from 'lucide-react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { fadeInUp } from '@/animations'
import { ROUTES } from '@/constants/routes'
import { useIsMobile } from '@/hooks/useIsMobile'
import { cn } from '@/utils/cn'

const TITLE = 'Who is signing in?'

const PEOPLE = [
  { title: 'Shop owner', text: 'Bills, orders and your menu', to: ROUTES.ownerLogin, Icon: Store, main: true },
  { title: 'Shop staff', text: 'Sign in with today’s staff code', to: ROUTES.staffLogin, Icon: Users, main: false },
  { title: 'Customer', text: 'Your orders, prizes and coins', to: ROUTES.login, Icon: UserRound, main: false },
]

/** The home page's Sign in: shops use it most, so it asks who it is before opening a sign-in page. */
export function SignInMenu() {
  const [open, setOpen] = useState(false)
  const isMobile = useIsMobile()

  const trigger = (
    <button
      type="button"
      className="inline-flex h-[46px] shrink-0 items-center gap-2 rounded-[14px] bg-gold px-3.5 text-[16px] font-bold text-mkt-on-gold transition hover:brightness-105 sm:px-[18px]"
    >
      Sign in
      <ChevronDown className="hidden size-4 sm:block" strokeWidth={2.5} aria-hidden />
    </button>
  )
  const close = (
    <button
      type="button"
      aria-label="Close"
      onClick={() => setOpen(false)}
      className="grid size-11 shrink-0 place-items-center rounded-full bg-mkt-sand text-mkt-on-gold transition hover:brightness-95"
    >
      <X className="size-[22px]" aria-hidden />
    </button>
  )

  if (isMobile) {
    return (
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild>{trigger}</SheetTrigger>
        <SheetContent side="bottom" showCloseButton={false} className="gap-3 rounded-t-[26px] px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-5">
          <div className="flex items-center justify-between gap-3">
            <SheetTitle className="font-heading text-[23px] font-extrabold leading-tight">{TITLE}</SheetTitle>
            {close}
          </div>
          <SheetDescription className="sr-only">Choose shop owner, shop staff or customer.</SheetDescription>
          <Choices />
        </SheetContent>
      </Sheet>
    )
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={10}
        aria-label={TITLE}
        className="flex w-[384px] max-w-[calc(100vw-2rem)] flex-col gap-2.5 rounded-3xl bg-background px-4 pb-2.5 pt-4 text-foreground shadow-2xl"
      >
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-heading text-[21px] font-extrabold leading-tight">{TITLE}</h2>
          {close}
        </div>
        <Choices />
      </PopoverContent>
    </Popover>
  )
}

function Choices() {
  return (
    <motion.div variants={fadeInUp} initial="hidden" animate="visible" className="flex flex-col gap-2.5">
      {PEOPLE.map(({ title, text, to, Icon, main }) => (
        <Link
          key={to}
          to={to}
          className={cn(
            'flex min-h-[76px] items-center gap-3 rounded-[18px] border px-3.5 py-3 transition hover:border-primary',
            main ? 'border-gold bg-mkt-ticket text-mkt-on-gold' : 'border-border bg-surface text-foreground',
          )}
        >
          <span className={cn('grid size-12 shrink-0 place-items-center rounded-[14px]', main ? 'bg-gold text-mkt-on-gold' : 'bg-mkt-tint text-mkt-tint-ink')}>
            <Icon className="size-6" aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[17px] font-bold">{title}</span>
            <span className={cn('mt-0.5 block text-[14.5px] leading-snug', main ? 'text-mkt-on-gold/80' : 'text-text-secondary')}>{text}</span>
          </span>
          <ChevronRight className="size-5 shrink-0" aria-hidden />
        </Link>
      ))}
      <p className="text-center text-[15px] text-text-secondary">
        New shop?{' '}
        <Link to={ROUTES.ownerSignup} className="inline-block py-2.5 font-semibold text-primary underline underline-offset-2">
          Register free
        </Link>
      </p>
    </motion.div>
  )
}
