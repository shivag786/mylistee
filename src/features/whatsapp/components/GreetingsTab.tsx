import { useEffect, useState, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { motion, useReducedMotion } from 'framer-motion'
import { AlertTriangle, CheckCircle2, Clock, Send, Smartphone, Store, Users } from 'lucide-react'
import { fadeInUp, staggerContainer, staggerItem } from '@/animations'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ConfirmationDialog } from '@/components/feedback/ConfirmationDialog'
import { ErrorState } from '@/components/feedback/ErrorState'
import { SkeletonList } from '@/components/feedback/skeletons'
import { apiClient } from '@/services/apiClient'
import { ApiError } from '@/types/api'
import { cn } from '@/utils/cn'
import { formatRelative } from '@/utils/format'
import { toast } from '@/utils/toast'
import { TemplateEditorSheet } from './TemplateEditorSheet'
import { WhatsAppPreview } from './WhatsAppPreview'
import {
  STATUS_LABEL,
  STATUS_TONE,
  sampleFor,
  type GreetingAudience,
  type GreetingOne,
  type GreetingPreview,
  type GreetingSlot,
  type GreetingState,
  type WaAdminState,
  type WaPreset,
  type WaTemplate,
} from '../types'

const KEY = ['admin', 'whatsapp', 'broadcasts'] as const

const GROUP_ICON: Record<GreetingAudience, typeof Users> = { shops: Store, customers: Users }

/** The messages a group needs: customers with a name and without one differ. */
const SLOTS: Record<GreetingAudience, { slot: GreetingSlot; label: string }[]> = {
  shops: [{ slot: 'shops', label: 'Message to shops' }],
  customers: [
    { slot: 'customers', label: 'When we know the name' },
    { slot: 'customersPlain', label: 'When there is no name' },
  ],
}

const rs = (n: number) => n.toLocaleString('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2 })
const people = (n: number) => `${n.toLocaleString('en-IN')} ${n === 1 ? 'person' : 'people'}`

interface GreetingsTabProps {
  state: WaAdminState
  onChange: (s: WaAdminState) => void
}

/**
 * Admin → WhatsApp → Greetings: one message from Listee to all shops or all
 * customers. Shows how many people there are and the full cost before sending.
 */
export function GreetingsTab({ state, onChange }: GreetingsTabProps) {
  const qc = useQueryClient()
  const reduced = useReducedMotion()
  const [audience, setAudience] = useState<GreetingAudience>('shops')
  const [picked, setPicked] = useState<Partial<Record<GreetingSlot, string>>>({})
  const [preset, setPreset] = useState<WaPreset | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [phone, setPhone] = useState('')

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: KEY,
    queryFn: () => apiClient.get<GreetingState>('admin/whatsapp/broadcasts'),
    refetchInterval: (q) => (q.state.data?.recent.some((r) => r.status === 'sending') ? 4000 : false),
  })

  // A template approved meanwhile (webhook, sync) changes what can be sent.
  const approvedKey = state.templates.map((t) => `${t.id}:${t.status}`).join()
  useEffect(() => void qc.invalidateQueries({ queryKey: KEY }), [approvedKey, qc])

  const presetFor = (slot: GreetingSlot) => state.presets.find((p) => p.greeting === slot)
  const choices = (slot: GreetingSlot) => (data?.templates ?? []).filter((t) => slot !== 'customersPlain' || !t.usesName)
  const chosen = (slot: GreetingSlot) => {
    const list = choices(slot)
    return list.find((t) => t.id === picked[slot]) ?? list.find((t) => t.name === presetFor(slot)?.name)
  }

  const [main, plain] = SLOTS[audience].map((s) => chosen(s.slot))
  const request = { audience, template: main?.id ?? '', plainTemplate: main?.usesName ? plain?.id : undefined }
  const count = useQuery({
    queryKey: [...KEY, 'preview', request],
    queryFn: () => apiClient.get<GreetingPreview>('admin/whatsapp/broadcasts/preview', { query: request }),
    enabled: request.template !== '',
  })

  const fail = (e: unknown) => toast.error(e instanceof ApiError ? e.message : 'Could not send.')
  const send = useMutation({
    mutationFn: () => apiClient.post<{ id: string; recipients: number }>('admin/whatsapp/broadcasts', request),
    onSuccess: (res) => {
      setConfirming(false)
      toast.success('Greeting is going out', `To ${people(res.recipients)}. The result shows below.`)
      void qc.invalidateQueries({ queryKey: KEY })
    },
    onError: (e) => {
      setConfirming(false)
      fail(e)
    },
  })
  const test = useMutation({
    mutationFn: () => apiClient.post<GreetingOne>('admin/whatsapp/broadcasts/one', { ...request, phone }),
    onSuccess: (res) => {
      toast.success(
        res.name ? `Sent to ${res.name}` : 'Sent',
        res.inGroup ? 'This is the real message. They are left out when you send to all.' : 'This number is not in the list, so it got a sample name.',
      )
      void qc.invalidateQueries({ queryKey: KEY })
    },
    onError: fail,
  })

  if (isLoading) return <SkeletonList rows={4} />
  if (isError || !data) return <ErrorState onRetry={() => void refetch()} />

  const group = data.groups.find((g) => g.key === audience)
  const c = request.template !== '' ? count.data : undefined
  // Before approval nothing can be counted exactly: everyone with a mobile, at Meta's marketing price.
  const roughCount = group ? group.withMobile - group.stopped : 0
  const recipients = c?.recipients ?? roughCount
  const cost = c?.cost ?? roughCount * state.wallet.prices.marketing

  return (
    <motion.div variants={staggerContainer} initial={reduced ? false : 'hidden'} animate="visible" className="space-y-4">
      <motion.div variants={staggerItem} className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Who gets it">
        {[...data.groups].reverse().map((g) => {
          const Icon = GROUP_ICON[g.key]
          const on = g.key === audience
          return (
            <button
              key={g.key}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setAudience(g.key)}
              className={cn(
                'rounded-2xl border p-4 text-left transition-colors',
                on ? 'border-primary bg-primary-soft/40' : 'border-border bg-surface hover:border-primary',
              )}
            >
              <span className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-body font-semibold text-foreground">
                  <Icon className="size-5 text-primary" aria-hidden /> {g.label}
                </span>
                {on && <CheckCircle2 className="size-5 text-primary" aria-hidden />}
              </span>
              <span className="mt-2 block text-display font-bold leading-tight text-foreground">{g.total.toLocaleString('en-IN')}</span>
              <span className="block text-small text-text-secondary">
                {g.withMobile.toLocaleString('en-IN')} with a mobile number
                {g.key === 'customers' && ` · ${g.withName} with name, ${g.withoutName} without`}
                {g.stopped > 0 && ` · ${g.stopped} said STOP`}
              </span>
            </button>
          )
        })}
      </motion.div>

      <div className="grid gap-4 xl:grid-cols-[1fr_360px]">
        <motion.div variants={staggerItem} className={cn('grid gap-4', SLOTS[audience].length > 1 && 'md:grid-cols-2')}>
          {SLOTS[audience].map(({ slot, label }) => (
            <SlotCard
              key={slot}
              slot={slot}
              label={label}
              state={state}
              chosen={chosen(slot)}
              choices={choices(slot)}
              preset={presetFor(slot)}
              onPick={(id) => setPicked((p) => ({ ...p, [slot]: id }))}
              onOpenPreset={setPreset}
            />
          ))}
        </motion.div>

        <motion.div variants={staggerItem}>
          <Card padding="lg" className="space-y-4 xl:sticky xl:top-20">
            <div>
              <p className="text-small text-text-muted">{c ? 'Total cost, GST included' : 'Estimated cost, GST included'}</p>
              <p className="text-display font-bold leading-tight text-foreground">{rs(cost)}</p>
              <p className="text-caption text-text-secondary">
                {people(recipients)}
                {recipients > 0 && ` × ${rs(cost / recipients)} each`}
              </p>
            </div>
            <dl className="space-y-1.5 border-t border-border pt-3 text-caption">
              <Row label="Wallet now" value={rs(state.wallet.balance)} />
              <Row label="Wallet after" value={rs(state.wallet.balance - cost)} />
              {c && c.second > 0 && <Row label="Without a name" value={people(c.second)} />}
              {c && c.alreadyGot > 0 && <Row label="Already got it (left out)" value={people(c.alreadyGot)} />}
            </dl>

            {c && c.skippedNoName > 0 && (
              <Note>{people(c.skippedNoName)} without a name will be left out until the second message is approved.</Note>
            )}
            {c && !c.affordable && <Note>The wallet can spend only {rs(c.spendable)}. Add money at Meta, then record it in Meta wallet.</Note>}
            {!data.active && <Note>WhatsApp is switched off. Turn it on in Connection.</Note>}

            <Button
              size="lg"
              className="w-full"
              leftIcon={<Send className="size-4" />}
              disabled={!data.active || !c || count.isFetching || c.recipients === 0 || !c.affordable}
              onClick={() => setConfirming(true)}
            >
              {c ? `Send to ${people(c.recipients)}` : main ? 'Counting…' : 'Needs Meta approval first'}
            </Button>

            {main && (
              <div className="space-y-1.5 border-t border-border pt-3">
                <Label htmlFor="greeting-test">{audience === 'shops' ? 'Send to one shop first' : 'Send to one customer first'}</Label>
                <div className="flex gap-2">
                  <Input id="greeting-test" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Mobile number" />
                  <Button
                    variant="outline"
                    size="md"
                    leftIcon={<Smartphone className="size-4" />}
                    disabled={phone.replace(/\D/g, '').length < 10}
                    isLoading={test.isPending}
                    onClick={() => test.mutate()}
                  >
                    Test
                  </Button>
                </div>
              </div>
            )}
          </Card>
        </motion.div>
      </div>

      {data.recent.length > 0 && (
        <motion.section variants={fadeInUp} className="space-y-2">
          <h2 className="text-body font-semibold text-foreground">Sent greetings</h2>
          <div className="grid gap-3 md:grid-cols-2">
            {data.recent.map((r) => (
              <Card key={r.id} padding="md" className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-caption font-semibold text-foreground">{r.template ?? 'Removed template'}</p>
                    <p className="text-small text-text-muted">
                      {r.audience} · {r.createdAt ? formatRelative(r.createdAt) : ''}
                    </p>
                  </div>
                  <Badge tone={r.status === 'done' ? 'success' : r.status === 'sending' ? 'info' : 'danger'}>
                    {r.status === 'done' ? 'Done' : r.status === 'sending' ? 'Sending' : 'Stopped midway'}
                  </Badge>
                </div>
                <p className="text-small text-text-secondary">
                  {r.sent} of {r.recipients} sent · {r.delivered} delivered · {r.read} read
                  {r.failed > 0 && <span className="text-destructive"> · {r.failed} failed</span>}
                </p>
                <p className="text-small text-text-secondary">Cost {rs(r.cost)}</p>
                {(r.failed > 0 || r.status === 'stopped') && (
                  <p className="text-small text-text-muted">Send again to reach only the people who missed it.</p>
                )}
              </Card>
            ))}
          </div>
        </motion.section>
      )}

      <TemplateEditorSheet
        open={preset !== null}
        onOpenChange={(open) => !open && setPreset(null)}
        state={state}
        preset={preset}
        onCreated={(t) => {
          onChange({ ...state, templates: [t, ...state.templates.filter((x) => x.id !== t.id)] })
          setPreset(null)
        }}
      />
      <ConfirmationDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={`Send to ${people(recipients)}?`}
        description={`This goes to ${group?.label.toLowerCase()} on WhatsApp now and costs about ${rs(cost)}. A sent message cannot be taken back.`}
        confirmLabel="Send now"
        isLoading={send.isPending}
        onConfirm={() => send.mutate()}
      />
    </motion.div>
  )
}

interface SlotCardProps {
  slot: GreetingSlot
  label: string
  state: WaAdminState
  chosen: GreetingState['templates'][number] | undefined
  choices: GreetingState['templates']
  preset: WaPreset | undefined
  onPick: (id: string) => void
  onOpenPreset: (p: WaPreset) => void
}

/** One message: the approved template to use, or the ready-made one still to be approved. */
function SlotCard({ slot, label, state, chosen, choices, preset, onPick, onOpenPreset }: SlotCardProps) {
  const submitted: WaTemplate | undefined = state.templates.find((t) => t.name === preset?.name)
  const shown = chosen ?? submitted
  const vars = shown ? shown.variables.body : (preset?.bodyVars ?? [])
  const sample = (v: (typeof vars)[number]) =>
    v.source === 'customer_name' && slot === 'shops' ? (presetSample(preset) ?? sampleFor(v, state.sources)) : sampleFor(v, state.sources)

  return (
    <Card padding="lg" className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-body font-semibold text-foreground">{label}</h2>
        {shown ? (
          <Badge tone={STATUS_TONE[shown.status] ?? 'neutral'}>{STATUS_LABEL[shown.status] ?? shown.status}</Badge>
        ) : (
          <Badge tone="neutral">Not sent to Meta yet</Badge>
        )}
      </div>

      {choices.length > 0 && (
        <Select value={chosen?.id ?? ''} onValueChange={onPick}>
          <SelectTrigger aria-label={label}>
            <SelectValue placeholder="Pick another approved message" />
          </SelectTrigger>
          <SelectContent>
            {choices.map((t) => (
              <SelectItem key={t.id} value={t.id}>
                {t.displayName}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}

      <WhatsAppPreview
        header={shown ? shown.header : preset?.header?.text}
        headerFormat={shown ? shown.headerFormat : preset?.header?.format}
        headerImageUrl={shown?.headerMediaUrl}
        body={shown?.body ?? preset?.body ?? ''}
        footer={shown ? shown.footer : preset?.footer}
        buttons={shown?.buttons ?? preset?.buttons}
        values={vars.map(sample)}
      />

      {!chosen && submitted && submitted.status !== 'REJECTED' && (
        <p className="flex items-start gap-1.5 text-small text-text-secondary">
          <Clock className="mt-0.5 size-3.5 shrink-0" aria-hidden /> Meta is checking it. This usually takes a few minutes to a day.
        </p>
      )}
      {!chosen && submitted?.status === 'REJECTED' && <Note>{submitted.rejectionReason || 'Meta did not approve this message.'}</Note>}
      {!submitted && !chosen && preset && (
        <Button variant="outline" size="md" className="w-full" onClick={() => onOpenPreset(preset)}>
          Check words and send for approval
        </Button>
      )}
    </Card>
  )
}

const presetSample = (preset: WaPreset | undefined) => preset?.bodyVars[0]?.sample

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-text-secondary">{label}</dt>
      <dd className="font-medium text-foreground">{value}</dd>
    </div>
  )
}

function Note({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-start gap-2 rounded-xl bg-destructive/10 p-3 text-small text-foreground">
      <AlertTriangle className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden />
      <span>{children}</span>
    </p>
  )
}
