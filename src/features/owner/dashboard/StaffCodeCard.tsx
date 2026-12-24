import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Copy, KeyRound, Share2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { ROUTES } from '@/constants/routes'
import { useOwnerBusiness } from '@/features/owner/hooks/useOwner'
import { ownerService } from '@/features/owner/services/ownerService'
import { toast } from '@/utils/toast'

/**
 * Today's code for staff who bill on the web. Only the owner sees it; staff type
 * it with their own mobile and PIN. A new one starts by itself every morning.
 */
export function StaffCodeCard() {
  const { data: shop } = useOwnerBusiness()
  const { data, refetch } = useQuery({
    queryKey: ['owner', 'staff-day-code'],
    queryFn: () => ownerService.staffDayCode(),
    // Asks again when today's code has ended, on a screen left open overnight.
    refetchInterval: (q) => (q.state.data ? Math.max(1000, new Date(q.state.data.until).getTime() - Date.now() + 1000) : false),
  })
  if (!data) return null

  const until = new Date(data.until).toLocaleString('en-IN', { hour: 'numeric', minute: '2-digit', weekday: 'short' })
  const link = `${window.location.origin}${ROUTES.staffLogin}`
  const message = `${shop?.name ?? 'Shop'}: today's staff code is ${data.code}. Sign in at ${link} with your mobile number and PIN. It works until ${until}.`

  /** Never hand out a code that ended while this page was open. */
  async function fresh() {
    if (new Date(data!.until).getTime() > Date.now()) return true
    await refetch()
    toast.info('A new code has started. Please try again.')
    return false
  }

  async function copy() {
    if (!(await fresh())) return
    try {
      await navigator.clipboard.writeText(data!.code)
      toast.success('Code copied')
    } catch {
      toast.error('Could not copy. Please type the code.')
    }
  }

  async function share() {
    if (!(await fresh())) return
    if (!navigator.share) {
      window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, '_blank', 'noopener')
      return
    }
    try {
      await navigator.share({ text: message })
    } catch {
      /* closed without sharing */
    }
  }

  return (
    <Card padding="md" className="flex flex-wrap items-center gap-x-4 gap-y-3" role="region" aria-label="Staff code for today">
      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
        <KeyRound className="size-5" aria-hidden />
      </span>
      <div className="min-w-0 flex-1 basis-48">
        <p className="text-caption font-semibold text-text-secondary">Staff code for today</p>
        {data.staffCount > 0 ? (
          <>
            <p className="text-title font-extrabold tabular-nums tracking-[0.2em] text-foreground">{data.code}</p>
            <p className="text-small text-text-secondary">Staff need it to bill on the web. Only you can see it. Changes {until}.</p>
          </>
        ) : (
          <p className="text-caption text-foreground">Let your staff bill on the web with their own name. Add them first.</p>
        )}
      </div>
      {data.staffCount > 0 ? (
        <div className="flex w-full gap-2 sm:w-auto">
          <Button size="md" variant="outline" className="flex-1" leftIcon={<Copy className="size-4" />} onClick={() => void copy()}>
            Copy
          </Button>
          <Button size="md" className="flex-1" leftIcon={<Share2 className="size-4" />} onClick={() => void share()}>
            Share
          </Button>
        </div>
      ) : (
        <Button asChild size="md" variant="outline">
          <Link to={ROUTES.owner.staff}>Add staff</Link>
        </Button>
      )}
    </Card>
  )
}
