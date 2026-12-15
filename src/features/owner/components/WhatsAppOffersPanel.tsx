import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Send, Clock, Users, Info, CheckCircle2, AlertTriangle, UserCheck, Save, Pencil, Trash2, Hourglass } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ErrorState } from '@/components/feedback/ErrorState'
import { SkeletonList } from '@/components/feedback/skeletons'
import { ConfirmationDialog } from '@/components/feedback/ConfirmationDialog'
import { apiClient } from '@/services/apiClient'
import { toast } from '@/utils/toast'
import { ApiError } from '@/types/api'
import { MESSAGES } from '@/constants/messages'
import { cn } from '@/utils/cn'
import { WhatsAppPreview } from '@/features/whatsapp/components/WhatsAppPreview'
import type { TemplateButton, TemplateVariables } from '@/features/whatsapp/types'
import { WhatsAppPeoplePicker } from './WhatsAppPeoplePicker'

interface OfferTemplate {
  id: string
  name: string
  headerFormat: string | null
  header: string | null
  headerMediaUrl: string | null
  body: string
  footer: string | null
  buttons: TemplateButton[]
  variables: TemplateVariables
  /** The blanks the owner types: "body.1" → "Offer". */
  fields: { key: string; label: string; sample: string }[]
}

/** A kind of offer message: ready (approved by WhatsApp) or still waiting. */
interface OfferKind extends Omit<OfferTemplate, 'id' | 'name'> {
  key: string
  templateId: string | null
  title: string
  status: 'ready' | 'pending' | 'rejected' | 'soon'
}

interface OfferDraft {
  id: string
  kind: string
  values: Record<string, string>
  audience: string
  phones: string[]
  timesSent: number
  lastSentAt: string | null
  updatedAt: string | null
}

const KIND_STATUS: Record<OfferKind['status'], { label: string; tone: string }> = {
  ready: { label: 'Ready to send', tone: 'bg-emerald-100 text-emerald-800' },
  pending: { label: 'Waiting for WhatsApp approval', tone: 'bg-amber-100 text-amber-900' },
  rejected: { label: 'Not approved', tone: 'bg-rose-100 text-rose-700' },
  soon: { label: 'Coming soon', tone: 'bg-surface-muted text-text-secondary' },
}

interface WhatsAppSummary {
  kinds: OfferKind[]
  drafts: OfferDraft[]
  blockedReason: string | null
  quota: { limit: number | null; used: number; remaining: number | null }
  perPhoneLimit: number
  shop: { shop_name: string; shop_slug: string; shop_link: string; shop_phone: string | null; shop_image: string | null }
  templates: OfferTemplate[]
  audiences: { key: string; label: string; count: number }[]
  /** The shop pays per offer from its WhatsApp balance. */
  shopPays?: boolean
  balance?: number
  price?: number
  /** Offers the balance pays for (null when Listee pays). */
  affordable?: number | null
  recent: {
    id: string
    template: string | null
    audience: string
    recipients: number
    sent: number
    failed: number
    finished: boolean
    createdAt: string | null
  }[]
}

const KEY = ['owner', 'whatsapp'] as const

/**
 * WhatsApp offers: pick one of Listee's approved, ready-made templates, type
 * your offer into its blanks, choose who gets it and send. Each offer comes
 * out of the shop's WhatsApp balance; shows why sending is paused, if it is.
 */
export function WhatsAppOffersPanel({ onRecharge }: { onRecharge?: () => void }) {
  const qc = useQueryClient()
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: KEY, queryFn: () => apiClient.get<WhatsAppSummary>('business/whatsapp') })

  const [kindKey, setKindKey] = useState<string | null>(null)
  const [values, setValues] = useState<Record<string, string>>({})
  // The saved offer being changed or sent, if any.
  const [draftId, setDraftId] = useState<string | null>(null)
  const [audience, setAudience] = useState('everyone')
  const [howMany, setHowMany] = useState('')
  const [confirming, setConfirming] = useState(false)
  // "Choose customers": the numbers ticked in the picker.
  const [phones, setPhones] = useState<string[]>([])
  const [picking, setPicking] = useState(false)

  const kinds = data?.kinds ?? []
  const template = kinds.find((k) => k.key === kindKey) ?? kinds.find((k) => k.status === 'ready') ?? kinds[0] ?? null
  useEffect(() => setHowMany(''), [audience])

  function chooseKind(key: string) {
    if (key === template?.key) return
    setKindKey(key)
    setValues({})
    setDraftId(null)
  }

  function openDraft(d: OfferDraft) {
    setKindKey(d.kind)
    setValues({ ...d.values })
    setAudience(d.audience)
    setPhones(d.phones)
    setDraftId(d.id)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function startNew() {
    setValues({})
    setDraftId(null)
    setPhones([])
  }

  const save = useMutation({
    mutationFn: () => {
      const body = { kind: template?.key, values, audience, ...(audience === 'picked' ? { phones } : {}) }
      return draftId
        ? apiClient.put<{ drafts: OfferDraft[] }>(`business/whatsapp/drafts/${draftId}`, body)
        : apiClient.post<{ drafts: OfferDraft[] }>('business/whatsapp/drafts', body)
    },
    onSuccess: (res) => {
      toast.success(template?.status === 'ready' ? 'Offer saved. Send it whenever you like.' : 'Offer saved. You can send it once WhatsApp approves this message.')
      if (!draftId) setDraftId(res.drafts[0]?.id ?? null)
      qc.setQueryData<WhatsAppSummary>(KEY, (old) => (old ? { ...old, drafts: res.drafts } : old))
    },
    onError: (e) => toast.error(e instanceof ApiError ? ((e.errors && Object.values(e.errors)[0]?.[0]) ?? e.message) : MESSAGES.errors.generic),
  })

  const remove = useMutation({
    mutationFn: (id: string) => apiClient.delete<{ drafts: OfferDraft[] }>(`business/whatsapp/drafts/${id}`),
    onSuccess: (res, id) => {
      toast.success('Offer deleted')
      if (id === draftId) startNew()
      qc.setQueryData<WhatsAppSummary>(KEY, (old) => (old ? { ...old, drafts: res.drafts } : old))
    },
    onError: () => toast.error(MESSAGES.errors.generic),
  })

  const send = useMutation({
    mutationFn: () =>
      apiClient.post<{ recipients: number }>('business/whatsapp', {
        template: template?.templateId,
        audience,
        draft: draftId ?? undefined,
        values,
        limit: count || undefined,
        ...(audience === 'picked' ? { phones } : {}),
      }),
    onSuccess: (res) => {
      toast.success(`Sending to ${res.recipients} customers on WhatsApp`)
      setConfirming(false)
      void qc.invalidateQueries({ queryKey: KEY })
      void qc.invalidateQueries({ queryKey: ['owner', 'whatsapp-report'] })
      void qc.invalidateQueries({ queryKey: ['owner', 'whatsapp-wallet'] })
    },
    onError: (e) => {
      setConfirming(false)
      toast.error(e instanceof ApiError ? ((e.errors && Object.values(e.errors)[0]?.[0]) ?? e.message) : MESSAGES.errors.generic)
    },
  })

  // What the customer sees: the shop's own details and the owner's typed blanks.
  const preview = useMemo(() => {
    if (!template || !data) return null
    const context: Record<string, string> = {
      customer_name: 'Priya',
      shop_name: data.shop.shop_name,
      shop_link: data.shop.shop_link,
      shop_slug: data.shop.shop_slug,
      shop_phone: data.shop.shop_phone ?? '',
    }
    const body = template.variables.body.map((v, i) =>
      v.source === 'custom' ? values[`body.${i}`] ?? '' : v.source === 'fixed' ? v.value ?? '' : context[v.source] ?? '',
    )
    const h = template.variables.header
    const header = h ? (h.source === 'custom' ? values.header ?? '' : context[h.source] ?? '') : undefined
    const image = h?.source === 'shop_image' ? data.shop.shop_image : template.headerMediaUrl
    return { body, header, image }
  }, [template, values, data])

  if (isLoading) return <SkeletonList rows={4} />
  if (isError || !data) return <ErrorState onRetry={() => refetch()} />

  const selected =
    audience === 'picked' ? { key: 'picked', label: 'Chosen customers', count: phones.length } : data.audiences.find((a) => a.key === audience)
  const remaining = data.quota.remaining
  const affordable = data.affordable ?? null
  const maxSend = selected
    ? Math.min(selected.count, remaining === null ? Number.MAX_SAFE_INTEGER : remaining, affordable === null ? Number.MAX_SAFE_INTEGER : affordable)
    : 0
  const count = howMany ? Math.min(Number(howMany) || 0, maxSend) : maxSend
  const filled = template ? template.fields.every((f) => (values[f.key] ?? '').trim() !== '') : false
  const ready = template?.status === 'ready'
  const canSend = !data.blockedReason && !!template && ready && filled && count > 0
  const titleOf = (key: string) => kinds.find((k) => k.key === key)?.title ?? 'Offer'
  const statusOf = (key: string) => kinds.find((k) => k.key === key)?.status ?? 'soon'

  return (
    <div className="space-y-4">
      {/* The wallet pays for every offer: balance, price, how many it covers. */}
      <Card padding="md" className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-small font-semibold text-text-muted">WhatsApp balance</p>
          <p className={cn('text-title font-extrabold', (data.balance ?? 0) < (data.price ?? 0) ? 'text-destructive' : 'text-foreground')}>{rupee(data.balance ?? 0)}</p>
          <p className="text-small text-text-secondary">
            {rupee(data.price ?? 0)} per customer per offer · enough for <b className="text-foreground">{affordable ?? 0}</b>{' '}
            {affordable === 1 ? 'customer' : 'customers'} · {data.quota.used} sent this month
          </p>
        </div>
        {onRecharge && (
          <Button size="sm" onClick={onRecharge}>
            Recharge
          </Button>
        )}
      </Card>

      {data.blockedReason && !(kinds.length > 0 && !kinds.some((k) => k.status === 'ready')) && (
        <Card padding="md" className="flex items-start gap-3 border-warning/40 bg-warning-soft">
          <Clock className="mt-0.5 size-5 shrink-0 text-warning" aria-hidden />
          <p className="text-caption font-medium text-foreground">{data.blockedReason}</p>
        </Card>
      )}

      {data.drafts.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-body font-semibold text-foreground">Your saved offers</h2>
          <ul className="grid gap-2 sm:grid-cols-2">
            {data.drafts.map((d) => {
              const st = KIND_STATUS[statusOf(d.kind)]
              return (
                <li key={d.id}>
                  <Card padding="sm" className={cn('min-w-0 space-y-1.5', d.id === draftId && 'border-primary ring-1 ring-primary')}>
                    <div className="flex items-start justify-between gap-2">
                      <p className="min-w-0 truncate text-caption font-bold text-foreground">{titleOf(d.kind)}</p>
                      <span className={cn('shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold', st.tone)}>{st.label}</span>
                    </div>
                    <p className="line-clamp-2 text-small text-text-secondary">{Object.values(d.values).join(' · ') || 'Nothing filled in yet'}</p>
                    <p className="text-[11px] text-text-muted">
                      {d.audience === 'picked' ? `${d.phones.length} chosen customers` : data.audiences.find((a) => a.key === d.audience)?.label ?? d.audience}
                      {d.timesSent > 0 ? ` · sent ${d.timesSent}×` : ''}
                    </p>
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      <Button size="sm" variant="outline" leftIcon={<Pencil className="size-3.5" />} onClick={() => openDraft(d)}>
                        Open
                      </Button>
                      <Button size="sm" variant="ghost" aria-label="Delete offer" onClick={() => window.confirm('Delete this saved offer?') && remove.mutate(d.id)}>
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  </Card>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      {kinds.length > 0 && template && (
        <div className="grid gap-4 md:grid-cols-[1fr_300px]">
          <div className="space-y-4">
            {/* 1. Message */}
            <Card padding="md" className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-body font-semibold text-foreground">1. Pick a message</h2>
                {draftId && (
                  <button type="button" onClick={startNew} className="text-small font-semibold text-primary underline">
                    Start a new offer
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {kinds.map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => chooseKind(t.key)}
                    aria-pressed={template.key === t.key}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-small font-medium transition-colors',
                      template.key === t.key ? 'border-[#25D366] bg-[#25D366]/10 text-foreground' : 'border-border text-text-secondary hover:border-border-strong',
                    )}
                  >
                    {t.status === 'ready' ? (
                      <CheckCircle2 className="size-3.5 text-success" aria-hidden />
                    ) : (
                      <Hourglass className="size-3.5 text-amber-600" aria-hidden />
                    )}
                    {t.title}
                  </button>
                ))}
              </div>
              <p className={cn('rounded-lg px-3 py-2 text-small font-semibold', KIND_STATUS[template.status].tone)}>
                {KIND_STATUS[template.status].label}
                {template.status === 'ready' ? '' : ' · fill it in and save it now, send it once it is approved.'}
              </p>
              {template.fields.length > 0 && (
                <div className="grid gap-3 sm:grid-cols-2">
                  {template.fields.map((f) => (
                    <div key={f.key} className="space-y-1.5">
                      <Label htmlFor={`wf-${f.key}`}>{f.label}</Label>
                      <Input
                        id={`wf-${f.key}`}
                        value={values[f.key] ?? ''}
                        maxLength={200}
                        onChange={(e) => setValues({ ...values, [f.key]: e.target.value })}
                        placeholder={f.sample ? `e.g. ${f.sample}` : undefined}
                      />
                    </div>
                  ))}
                </div>
              )}
              <p className="text-small text-text-muted">Your shop name, link and each customer’s name are filled in for you.</p>
            </Card>

            {/* 2. Who */}
            <Card padding="md" className="space-y-3">
              <h2 className="text-body font-semibold text-foreground">2. Who should get it?</h2>
              <div className="grid gap-2 sm:grid-cols-2">
                {data.audiences.map((a) => (
                  <button
                    key={a.key}
                    type="button"
                    onClick={() => setAudience(a.key)}
                    aria-pressed={audience === a.key}
                    className={cn(
                      'flex items-center justify-between gap-2 rounded-2xl border p-3 text-left transition-colors',
                      audience === a.key ? 'border-primary bg-primary-soft ring-1 ring-primary' : 'border-border hover:border-border-strong',
                    )}
                  >
                    <span className="text-caption font-semibold text-foreground">{a.label}</span>
                    <Badge tone={audience === a.key ? 'primary' : 'neutral'} className="gap-1">
                      <Users className="size-3" aria-hidden /> {a.count}
                    </Badge>
                  </button>
                ))}
              </div>
              {selected && selected.count > 0 && audience !== 'picked' && (
                <div className="flex items-center gap-3">
                  <Label htmlFor="wa-count" className="shrink-0">Send to</Label>
                  <Input
                    id="wa-count"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={maxSend}
                    value={howMany}
                    placeholder={String(maxSend)}
                    onChange={(e) => setHowMany(e.target.value)}
                    className="w-28"
                  />
                  <span className="text-small text-text-muted">of {maxSend} (newest first)</span>
                </div>
              )}
              <button
                type="button"
                onClick={() => {
                  setAudience('picked')
                  setPicking(true)
                }}
                aria-pressed={audience === 'picked'}
                className={cn(
                  'flex w-full items-center justify-between gap-2 rounded-2xl border p-3 text-left transition-colors',
                  audience === 'picked' ? 'border-primary bg-primary-soft ring-1 ring-primary' : 'border-dashed border-border-strong hover:border-primary',
                )}
              >
                <span className="flex items-center gap-2 text-caption font-semibold text-foreground">
                  <UserCheck className="size-4 text-primary" aria-hidden /> Choose customers one by one
                </span>
                <Badge tone={audience === 'picked' ? 'primary' : 'neutral'}>{phones.length > 0 ? `${phones.length} chosen` : 'Pick'}</Badge>
              </button>
              <p className="text-small text-text-muted">Only people with a mobile number. Counts are numbers, one message each.</p>
            </Card>
          </div>

          <div className="space-y-2 md:sticky md:top-4 md:self-start">
            <p className="text-small font-medium text-text-muted">What customers see</p>
            <WhatsAppPreview
              headerFormat={template.headerFormat}
              header={template.header}
              headerValue={preview?.header}
              headerImageUrl={preview?.image}
              body={template.body}
              values={preview?.body}
              footer={template.footer}
              buttons={template.buttons}
              shopName={data.shop.shop_name}
            />
          </div>
        </div>
      )}

      {kinds.length > 0 && template && (
        <>
          <CostBox
            people={selected?.count ?? 0}
            sending={count}
            price={data.price ?? 0}
            balance={data.balance ?? 0}
            onRecharge={onRecharge}
          />
          <div className="grid gap-2 sm:grid-cols-[auto_1fr]">
            <Button size="lg" variant="outline" leftIcon={<Save className="size-4" />} isLoading={save.isPending} onClick={() => save.mutate()}>
              {draftId ? 'Save changes' : 'Save offer'}
            </Button>
            <Button size="lg" leftIcon={<Send className="size-4" />} disabled={!canSend} onClick={() => setConfirming(true)}>
              {!ready
                ? 'Send after WhatsApp approves it'
                : !filled
                  ? 'Fill in your offer first'
                  : data.blockedReason
                    ? 'Sending is paused (see above)'
                    : count > 0
                      ? `Send on WhatsApp to ${count} ${count === 1 ? 'customer' : 'customers'}`
                      : 'Nobody to send to yet'}
            </Button>
          </div>
          <p className="flex items-start gap-1.5 text-small text-text-muted">
            <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            One offer a day, between 9 AM and 9 PM. One number gets at most {data.perPhoneLimit} offers from you a month, and anyone who replies STOP gets none.
          </p>
        </>
      )}

      {data.recent.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-body font-semibold text-foreground">Sent recently</h2>
          {data.recent.map((c) => (
            <Card key={c.id} padding="sm" className="flex items-start gap-3">
              {c.failed > 0 && c.sent === 0 ? (
                <AlertTriangle className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden />
              ) : (
                <CheckCircle2 className={cn('mt-0.5 size-4 shrink-0', c.finished ? 'text-success' : 'text-text-muted')} aria-hidden />
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-caption font-semibold text-foreground">{c.template ?? 'Offer'}</p>
                <p className="text-small text-text-muted">
                  {c.audience} · {c.finished ? `${c.sent} sent${c.failed ? `, ${c.failed} failed` : ''}` : `sending to ${c.recipients}…`}
                  {c.createdAt && ` · ${new Date(c.createdAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}`}
                </p>
              </div>
            </Card>
          ))}
        </section>
      )}

      {picking && (
        <WhatsAppPeoplePicker
          open
          value={phones}
          onClose={() => setPicking(false)}
          onDone={(next) => {
            setPhones(next)
            setPicking(false)
          }}
        />
      )}

      <ConfirmationDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={`Send to ${count} customers?`}
        description={`“${template?.title ?? ''}” goes out on WhatsApp now to ${count} ${count === 1 ? 'customer' : 'customers'}. ${count} × ${rupee(data.price ?? 0)} = ${rupee((data.price ?? 0) * count)} comes out of your WhatsApp balance (${rupee(data.balance ?? 0)} → ${rupee(Math.max(0, (data.balance ?? 0) - (data.price ?? 0) * count))}).`}
        confirmLabel="Send now"
        isLoading={send.isPending}
        onConfirm={() => send.mutate()}
      />
    </div>
  )
}

const rupee = (n: number) => `₹${(Math.round(n * 100) / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`

/**
 * What this send costs before it goes: customers × price per message, the
 * balance before and after, and how much to recharge when it falls short.
 */
function CostBox({
  people,
  sending,
  price,
  balance,
  onRecharge,
}: {
  people: number
  sending: number
  price: number
  balance: number
  onRecharge?: () => void
}) {
  const full = people * price
  const cost = sending * price
  const short = full - balance
  return (
    <Card padding="md" className="space-y-1.5 border-[#25D366]/50 bg-[#25D366]/5">
      <p className="text-caption font-bold text-foreground">What this costs</p>
      <div className="flex justify-between gap-2 text-caption">
        <span className="text-text-secondary">
          {sending} {sending === 1 ? 'customer' : 'customers'} × {rupee(price)}
        </span>
        <span className="font-extrabold text-foreground">{rupee(cost)}</span>
      </div>
      <div className="flex justify-between gap-2 text-small text-text-secondary">
        <span>Balance now → after sending</span>
        <span className="font-semibold">
          {rupee(balance)} → {rupee(Math.max(0, balance - cost))}
        </span>
      </div>
      {people > sending && short > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-warning-soft px-3 py-2 text-small font-semibold text-foreground">
          <span>
            All {people} need {rupee(full)}. Recharge {rupee(short)} more to reach everyone.
          </span>
          {onRecharge && (
            <Button size="sm" variant="outline" onClick={onRecharge}>
              Recharge
            </Button>
          )}
        </div>
      )}
    </Card>
  )
}
