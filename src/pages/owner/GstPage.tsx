import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ChevronDown, ChevronLeft, CircleCheck, Lock } from 'lucide-react'
import { ErrorState } from '@/components/feedback/ErrorState'
import { Spinner } from '@/components/feedback/Spinner'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { MESSAGES } from '@/constants/messages'
import { ROUTES } from '@/constants/routes'
import { FilterChip } from '@/features/owner/components/FilterChip'
import { COMMON_RATES, FSSAI_PATTERN, GSTIN_PATTERN, gstinState, gstOn, OTHER_RATES, useSaveGst } from '@/features/owner/gst'
import { useOwnerBusiness } from '@/features/owner/hooks/useOwner'
import { useProducts } from '@/features/owner/hooks/useProducts'
import { UpiSettings } from '@/features/pos/UpiSettings'
import { usePosBilling, type BillingSettings } from '@/features/pos/upi'
import { usePageTitle } from '@/hooks/usePageTitle'
import { ApiError } from '@/types/api'
import { cn } from '@/utils/cn'
import { formatAmount } from '@/utils/format'
import { toast } from '@/utils/toast'

/** "Do you have a GST number?" — No ends it there; Yes asks only what a GST bill needs. */
export function GstPage() {
  usePageTitle('GST billing & UPI')
  const billing = usePosBilling()
  const { data: shop } = useOwnerBusiness()
  return (
    <div className="space-y-5">
      <header className="flex items-center gap-1">
        <Link to={ROUTES.owner.profile} aria-label="Back to shop profile" className="-ml-2 grid size-11 place-items-center rounded-xl outline-none hover:bg-surface-muted focus-visible:ring-2 focus-visible:ring-primary">
          <ChevronLeft className="size-6" aria-hidden />
        </Link>
        <h1 className="text-title font-bold text-foreground">GST billing &amp; UPI</h1>
      </header>
      {billing.isLoading ? (
        <div className="flex min-h-[40dvh] items-center justify-center">
          <Spinner size={32} label="Loading GST and UPI settings" />
        </div>
      ) : !billing.data ? (
        <ErrorState onRetry={() => void billing.refetch()} />
      ) : (
        <>
          <section id="upi" className="max-w-2xl space-y-2">
            <h2 className="text-body-lg font-bold text-foreground">Your UPI</h2>
            <UpiSettings billing={billing.data} shopName={shop?.name ?? 'your shop'} />
          </section>
          <div id="gst">
            <GstForm billing={billing.data} />
          </div>
        </>
      )}
    </div>
  )
}

type Errors = Partial<Record<'gstin' | 'fssai' | 'prefix', string>>

function GstForm({ billing }: { billing: BillingSettings }) {
  const reduce = useReducedMotion()
  const navigate = useNavigate()
  const save = useSaveGst()
  const { data: shop } = useOwnerBusiness()
  const [has, setHas] = useState<boolean | null>(billing.gstEnabled ? true : billing.gstAnswered ? false : null)
  const [gstin, setGstin] = useState(billing.gstin ?? '')
  const [legalName, setLegalName] = useState(billing.legalName ?? '')
  const [rate, setRate] = useState(billing.defaultTaxRate)
  const [otherRates, setOtherRates] = useState(OTHER_RATES.includes(billing.defaultTaxRate))
  const [inclusive, setInclusive] = useState(billing.pricesIncludeTax)
  const [more, setMore] = useState(Boolean(billing.fssai || billing.invoicePrefix))
  const [fssai, setFssai] = useState(billing.fssai ?? '')
  const [prefix, setPrefix] = useState(billing.invoicePrefix ?? '')
  const [errors, setErrors] = useState<Errors>({})
  const state = gstinState(gstin)

  async function submit() {
    const found: Errors = {}
    if (has) {
      if (!GSTIN_PATTERN.test(gstin)) found.gstin = 'Enter all 15 letters and numbers, as on your GST certificate.'
      if (fssai && !FSSAI_PATTERN.test(fssai)) found.fssai = 'FSSAI number has 14 digits.'
    }
    setErrors(found)
    if (found.fssai) setMore(true)
    if (Object.keys(found).length > 0) return
    try {
      await save.mutateAsync(
        has
          ? {
              gstEnabled: true,
              gstin,
              legalName: legalName.trim() || null,
              defaultTaxRate: rate,
              pricesIncludeTax: inclusive,
              fssai: fssai || null,
              invoicePrefix: prefix || null,
            }
          : { gstEnabled: false },
      )
      toast.success(has ? 'GST shows on every bill now' : 'Saved. Bills stay without GST.')
      navigate(ROUTES.owner.more)
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : MESSAGES.errors.generic)
    }
  }

  const saveButton = (
    <Button fullWidth onClick={() => void submit()} isLoading={save.isPending} disabled={has === null}>
      {has ? 'Save GST' : 'Save'}
    </Button>
  )

  return (
    <div className={cn('grid gap-6', has && 'lg:grid-cols-[minmax(0,1fr)_360px]')}>
      <div className="min-w-0 space-y-5">
        <section className="space-y-3">
          <h2 id="gst-ask" className="text-body-lg font-bold text-foreground">
            Do you have a GST number?
          </h2>
          <div role="radiogroup" aria-labelledby="gst-ask" className="grid gap-3 sm:grid-cols-2">
            <Choice on={has === false} title="No" text="Bills stay without GST" onPick={() => setHas(false)} />
            <Choice on={has === true} title="Yes" text="GST shows on every bill" onPick={() => setHas(true)} />
          </div>
        </section>

        {has === false && (
          <>
            <p className="text-body text-text-secondary">Nothing else to fill. If you get a GST number later, come back here.</p>
            {saveButton}
          </>
        )}

        {has && !billing.available && (
          <Card className="flex flex-wrap items-center gap-4 border-gold/40 bg-gold-soft">
            <Lock className="size-6 shrink-0" aria-hidden />
            <p className="min-w-0 flex-1 basis-52 text-body text-foreground">GST bills are not in your plan. You can save your GST number now; it shows on bills after you change the plan.</p>
            <Button asChild size="md">
              <Link to={ROUTES.owner.subscription}>See plans</Link>
            </Button>
          </Card>
        )}

        <AnimatePresence initial={false}>
          {has && (
            <motion.div
              key="form"
              initial={reduce ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
              className="space-y-5"
            >
              <div className="space-y-1.5">
                <Label htmlFor="gstin">GST number</Label>
                <Input
                  id="gstin"
                  value={gstin}
                  onChange={(e) => setGstin(e.target.value.toUpperCase().replace(/[^0-9A-Z]/g, '').slice(0, 15))}
                  placeholder="15 letters and numbers"
                  autoCapitalize="characters"
                  autoComplete="off"
                  spellCheck={false}
                  aria-invalid={Boolean(errors.gstin)}
                  aria-describedby="gstin-note"
                  className="font-semibold tracking-wide"
                />
                <p id="gstin-note" className={cn('flex items-center gap-1.5 text-caption', errors.gstin ? 'text-destructive' : state ? 'text-success' : 'text-text-secondary')}>
                  {errors.gstin ?? (state ? <><CircleCheck className="size-4" aria-hidden /> {state}</> : `${gstin.length} of 15`)}
                </p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="legal">Legal name on GST</Label>
                <Input id="legal" value={legalName} onChange={(e) => setLegalName(e.target.value)} maxLength={160} placeholder="As on your GST certificate" />
              </div>

              <div className="space-y-2">
                <Label>GST rate</Label>
                <div className="flex flex-wrap gap-2" role="group" aria-label="GST rate">
                  {[...COMMON_RATES, ...(otherRates ? OTHER_RATES : [])].map((r) => (
                    <FilterChip key={r} active={rate === r} onClick={() => setRate(r)}>
                      {r}%
                    </FilterChip>
                  ))}
                  {!otherRates && (
                    <FilterChip active={false} onClick={() => setOtherRates(true)}>
                      Other
                    </FilterChip>
                  )}
                </div>
                <p className="text-caption text-text-secondary">Not sure about your rate? Ask your CA before you save.</p>
              </div>

              <div className="space-y-2">
                <Label id="gst-prices">Your menu prices</Label>
                <div role="radiogroup" aria-labelledby="gst-prices" className="grid gap-3 sm:grid-cols-2">
                  <Choice on={inclusive} title="GST is included" text={`₹105 stays ${formatAmount(gstOn(105, rate, true).total)}`} onPick={() => setInclusive(true)} />
                  <Choice on={!inclusive} title="Add GST on top" text={`₹105 becomes ${formatAmount(gstOn(105, rate, false).total)}`} onPick={() => setInclusive(false)} />
                </div>
              </div>

              <Card padding="none">
                <button
                  type="button"
                  onClick={() => setMore(!more)}
                  aria-expanded={more}
                  className="flex min-h-16 w-full items-center gap-3 rounded-card px-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-foreground">More for your bill</span>
                    <span className="block text-caption text-text-secondary">FSSAI number, bill number start (optional)</span>
                  </span>
                  <ChevronDown className={cn('size-5 transition-transform', more && 'rotate-180')} aria-hidden />
                </button>
                {more && (
                  <div className="grid gap-4 border-t border-border p-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="fssai">FSSAI number</Label>
                      <Input id="fssai" inputMode="numeric" value={fssai} onChange={(e) => setFssai(e.target.value.replace(/\D/g, '').slice(0, 14))} placeholder="14 digits" aria-invalid={Boolean(errors.fssai)} />
                      {errors.fssai && <p className="text-caption text-destructive">{errors.fssai}</p>}
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="prefix">Bill number starts with</Label>
                      <Input id="prefix" value={prefix} onChange={(e) => setPrefix(e.target.value.toUpperCase().replace(/[^0-9A-Z]/g, '').slice(0, 5))} placeholder="Up to 5 letters" />
                    </div>
                  </div>
                )}
              </Card>

              <div className="hidden lg:block">{saveButton}</div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {has && (
        <aside className="min-w-0 space-y-3">
          <h2 className="text-body-lg font-bold text-foreground">Your bill will look like this</h2>
          <BillPreview
            legalName={legalName.trim()}
            shopName={shop?.name ?? ''}
            gstin={gstin}
            fssai={fssai}
            rate={rate}
            inclusive={inclusive}
          />
          <div className="pt-2 lg:hidden">{saveButton}</div>
        </aside>
      )}
    </div>
  )
}

function Choice({ on, title, text, onPick }: { on: boolean; title: string; text: string; onPick: () => void }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      onClick={onPick}
      className={cn(
        'flex min-h-19 items-center gap-3.5 rounded-2xl border-2 px-4 py-3.5 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2',
        on ? 'border-primary bg-primary-soft' : 'border-border bg-surface hover:border-border-strong',
      )}
    >
      <span className={cn('grid size-6 shrink-0 place-items-center rounded-full border-2', on ? 'border-primary' : 'border-text-muted')}>
        {on && <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} className="size-3 rounded-full bg-primary" />}
      </span>
      <span className="min-w-0">
        <span className="block font-semibold text-foreground">{title}</span>
        <span className="block text-caption text-text-secondary">{text}</span>
      </span>
    </button>
  )
}

interface BillPreviewProps {
  legalName: string
  shopName: string
  gstin: string
  fssai: string
  rate: number
  inclusive: boolean
}

/** A small bill of the shop's own first items, with the GST as chosen. */
function BillPreview({ legalName, shopName, gstin, fssai, rate, inclusive }: BillPreviewProps) {
  const { data: products } = useProducts()
  const own = (products ?? []).filter((p) => p.sellingPrice > 0).slice(0, 2)
  const lines = own.length ? own.map((p) => ({ name: p.name, price: p.effectivePrice ?? p.sellingPrice })) : [{ name: 'One item', price: 100 }]
  const sum = lines.reduce((n, l) => n + l.price, 0)
  const tax = gstOn(sum, rate, inclusive)
  const row = 'flex justify-between gap-4'
  return (
    <div className="rounded-lg border border-border bg-white p-5 text-caption text-foreground shadow-soft">
      <div className="space-y-0.5 text-center">
        <p className="text-body font-bold">{legalName || shopName}</p>
        {legalName && <p>{shopName}</p>}
        <p className="break-all">GSTIN: {gstin || '…'}</p>
        {fssai && <p>FSSAI: {fssai}</p>}
        <p className="font-semibold">Tax invoice</p>
      </div>
      <div className="my-3 space-y-1 border-y border-dashed border-border-strong py-3 tabular-nums">
        {lines.map((l) => (
          <p key={l.name} className={row}>
            <span className="min-w-0 break-words">{l.name} x 1</span>
            <span>{formatAmount(l.price)}</span>
          </p>
        ))}
      </div>
      <div className="space-y-1 tabular-nums">
        <p className={row}><span>Before tax</span><span>{formatAmount(tax.before)}</span></p>
        <p className={row}><span>CGST {rate / 2}%</span><span>{formatAmount(tax.cgst)}</span></p>
        <p className={row}><span>SGST {rate / 2}%</span><span>{formatAmount(tax.sgst)}</span></p>
        <p className={cn(row, 'border-t border-border pt-2 text-body font-bold')}><span>Total</span><span>{formatAmount(tax.total)}</span></p>
      </div>
    </div>
  )
}
