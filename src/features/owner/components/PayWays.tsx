import { useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Banknote, CheckCircle2, Clock, Landmark, ReceiptText, Smartphone, TriangleAlert } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Switch } from '@/components/ui/switch'
import { Spinner } from '@/components/feedback/Spinner'
import { MESSAGES } from '@/constants/messages'
import { ROUTES } from '@/constants/routes'
import { SetUpiDialog } from '@/features/pos/SetUpiDialog'
import { ApiError } from '@/types/api'
import { cn } from '@/utils/cn'
import { toast } from '@/utils/toast'
import { usePayWays, useSavePayWays, type PayWayChange } from '../payWays'
import type { OwnerBusiness } from '../types'
import { ListeePaySwitch } from './ListeePaySwitch'
import { SettingsRow } from './SettingsRow'

function useChange() {
  const save = useSavePayWays()
  const change = (next: PayWayChange, done: string, then?: () => void) =>
    save.mutate(next, {
      onSuccess: () => {
        toast.success(done)
        then?.()
      },
      onError: (e) => toast.error(e instanceof ApiError ? e.reason : MESSAGES.errors.generic),
    })
  return { change, busy: save.isPending }
}

/** Listee Pay first, then cash and the shop's own UPI: each with its own switch, working at once. */
export function PayWays({ business }: { business: OwnerBusiness }) {
  const ways = usePayWays()
  const { change, busy } = useChange()
  const [setting, setSetting] = useState(false)
  const [warning, setWarning] = useState(false)
  const w = ways.data
  const listeePayWorks = Boolean(w?.listeePay.on && !w.listeePay.blocker)
  // With nothing else on, customers pay at the counter whatever the switch says.
  const cashOnly = !listeePayWorks && !w?.upi.on

  return (
    <>
      <div className="border-l-4 border-primary">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-3">
          <Badge tone="premium">Best for busy shops</Badge>
          <Link to={ROUTES.owner.listeePay} className="text-small font-semibold text-primary underline">
            Why Listee Pay
          </Link>
        </div>
        {w && <p className="px-4 pt-1.5 text-caption font-semibold text-foreground">A bill turns paid by itself. Fee {w.listeePay.feePercent}%.</p>}
        <ListeePaySwitch business={business} />
      </div>
      {!w ? (
        <div className="grid place-items-center p-4">
          {ways.isError ? (
            <Button size="sm" variant="outline" onClick={() => void ways.refetch()}>
              Try again
            </Button>
          ) : (
            <Spinner size={24} label="Loading ways to pay" />
          )}
        </div>
      ) : (
        <>
          <SettingsRow icon={<Banknote className="size-5" />} title="Cash" hint={cashOnly ? 'On: it is the only way to pay right now.' : 'Customer pays at the counter.'}>
            <Switch
              checked={w.cash || cashOnly}
              disabled={busy || cashOnly}
              onCheckedChange={(v) => change({ cash: v }, v ? 'Cash is on' : 'Cash is off')}
              aria-label="Cash"
            />
          </SettingsRow>
          <SettingsRow
            icon={<Smartphone className="size-5" />}
            title="My own UPI"
            hint={w.upi.id ? `${w.upi.id}. No fee. You check your bank for every bill.` : 'No fee. You check your bank for every bill.'}
            action={
              w.upi.id ? (
                <button type="button" onClick={() => setSetting(true)} className="min-h-8 text-small font-semibold text-primary underline">
                  Change UPI ID
                </button>
              ) : undefined
            }
          >
            <Switch
              checked={w.upi.on}
              disabled={busy}
              onCheckedChange={(v) => (v && !w.upi.id ? setSetting(true) : change({ upi: v }, v ? 'Customers can pay your UPI' : 'Your UPI is off for orders'))}
              aria-label="My own UPI"
            />
          </SettingsRow>
          {w.upi.on && (
            <SettingsRow
              icon={<Clock className="size-5" />}
              tone={w.upi.autoPaid ? 'warning' : undefined}
              title="Mark UPI bills paid by itself"
              hint={w.upi.autoPaid ? 'On: bills show Paid without anyone checking the bank.' : 'Off: you tap Received each time.'}
            >
              <Switch
                checked={w.upi.autoPaid}
                disabled={busy}
                onCheckedChange={(v) => (v ? setWarning(true) : change({ autoPaid: false }, 'You check each UPI payment yourself'))}
                aria-label="Mark UPI bills paid by itself"
              />
            </SettingsRow>
          )}
        </>
      )}
      {setting && w && <SetUpiDialog upiId={w.upi.id} upiName={w.upi.name} shopName={business.name} onClose={() => setSetting(false)} />}
      {warning && (
        <AutoPaidWarning
          listeePayWorks={listeePayWorks}
          busy={busy}
          onClose={() => setWarning(false)}
          onConfirm={() => change({ autoPaid: true }, 'UPI bills are marked paid by itself', () => setWarning(false))}
        />
      )}
    </>
  )
}

function AutoPaidWarning({ listeePayWorks, busy, onClose, onConfirm }: { listeePayWorks: boolean; busy: boolean; onClose: () => void; onConfirm: () => void }) {
  return (
    <Dialog open onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent className="max-h-[92dvh] max-w-md overflow-y-auto">
        <motion.span
          initial={{ scale: 0.7 }}
          animate={{ scale: 1 }}
          transition={{ type: 'spring', stiffness: 380, damping: 18 }}
          className="mx-auto grid size-16 place-items-center rounded-full bg-warning-soft text-warning"
        >
          <Landmark className="size-8" aria-hidden />
        </motion.span>
        <DialogHeader className="sm:text-center">
          <DialogTitle>Mark UPI bills paid without checking?</DialogTitle>
          <DialogDescription className="sr-only">What happens when UPI bills are marked paid by themselves</DialogDescription>
        </DialogHeader>
        <p className="flex items-start gap-2 rounded-xl bg-destructive-soft px-3 py-2.5 text-body font-semibold text-foreground">
          <TriangleAlert className="mt-0.5 size-5 shrink-0 text-destructive" aria-hidden />
          Listee cannot see your bank. A bill can show Paid even when no money came.
        </p>
        <div className="space-y-1.5 rounded-xl border border-border p-3 text-caption text-text-secondary">
          <p className="font-bold text-foreground">If you turn it on</p>
          <p>Every UPI bill turns paid when the order is complete.</p>
          <p>Reports count that money as received.</p>
        </div>
        <div className="space-y-2">
          {!listeePayWorks && (
            <Button asChild fullWidth variant="secondary">
              <Link to={ROUTES.owner.listeePay}>Use Listee Pay instead</Link>
            </Button>
          )}
          <Button fullWidth variant="outline" onClick={onClose} disabled={busy}>
            Keep checking myself
          </Button>
          <Button fullWidth variant="ghost" className="text-destructive" onClick={onConfirm} isLoading={busy}>
            Turn on anyway
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

const JOIN_RULES = (time: string) => ['The first bill is not paid', 'The first order is not complete', `It is within ${time}`]

const hours = (minutes: number) => (minutes % 60 === 0 ? `${minutes / 60} hr` : `${minutes} min`)

/** For how long a customer's second order goes on the first bill. */
export function RepeatOrderSetting() {
  const ways = usePayWays()
  const { change, busy } = useChange()
  const w = ways.data
  if (!w) return <div className="grid place-items-center p-4">{ways.isLoading && <Spinner size={24} label="Loading" />}</div>
  const on = w.repeatMinutes > 0
  const usual = w.repeatChoices.includes(120) ? 120 : w.repeatChoices[0]

  return (
    <>
      <SettingsRow icon={<ReceiptText className="size-5" />} title="Add to the same bill" hint={on ? 'On: one bill for both orders.' : 'Off: every order is a new bill.'}>
        <Switch
          checked={on}
          disabled={busy}
          onCheckedChange={(v) => change({ repeatMinutes: v ? usual : 0 }, v ? 'Second orders join the first bill' : 'Every order gets its own bill')}
          aria-label="Add to the same bill"
        />
      </SettingsRow>
      {on && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4 px-4 py-4">
          <div className="space-y-2">
            <p className="text-caption font-semibold text-foreground">For how long after the first order?</p>
            <div role="radiogroup" aria-label="For how long" className="grid grid-cols-4 gap-2 sm:max-w-md">
              {w.repeatChoices.map((m) => (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={m === w.repeatMinutes}
                  disabled={busy}
                  onClick={() => m !== w.repeatMinutes && change({ repeatMinutes: m }, `Within ${hours(m)} it joins the first bill`)}
                  className={cn(
                    'h-11 whitespace-nowrap rounded-xl border text-caption font-bold transition-colors',
                    m === w.repeatMinutes ? 'border-secondary bg-secondary text-secondary-foreground' : 'border-border bg-surface text-foreground hover:bg-surface-muted',
                  )}
                >
                  {hours(m)}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-1.5 text-caption text-text-secondary">
            <p className="font-semibold text-foreground">It joins only when all three are true</p>
            {JOIN_RULES(hours(w.repeatMinutes)).map((rule) => (
              <p key={rule} className="flex items-center gap-2">
                <CheckCircle2 className="size-4 shrink-0 text-success" aria-hidden /> {rule}
              </p>
            ))}
          </div>
          <p className="rounded-xl bg-info-soft px-3 py-2.5 text-caption text-foreground">Morning customer comes back in the evening: new order, new bill.</p>
        </motion.div>
      )}
    </>
  )
}
