import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate, useParams } from 'react-router-dom'
import {
  MessageCircle,
  KeyRound,
  RefreshCw,
  Plus,
  PlugZap,
  Copy,
  Trash2,
  Settings2,
  Store,
  Zap,
  CheckCheck,
  Check,
  AlertTriangle,
  Clock,
  Sparkles,
  Wallet,
  PiggyBank,
  Webhook,
  ShieldCheck,
} from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { PasswordInput } from '@/components/forms/PasswordInput'
import { ConfirmationDialog } from '@/components/feedback/ConfirmationDialog'
import { ErrorState } from '@/components/feedback/ErrorState'
import { SkeletonList } from '@/components/feedback/skeletons'
import { Spinner } from '@/components/feedback/Spinner'
import { apiClient } from '@/services/apiClient'
import { usePageTitle } from '@/hooks/usePageTitle'
import { toast } from '@/utils/toast'
import { ApiError } from '@/types/api'
import { cn } from '@/utils/cn'
import { WhatsAppPreview } from '@/features/whatsapp/components/WhatsAppPreview'
import { TemplateEditorSheet } from '@/features/whatsapp/components/TemplateEditorSheet'
import { TemplateSetupSheet } from '@/features/whatsapp/components/TemplateSetupSheet'
import { ShopBalancesTab, ShopBillingTab } from '@/features/whatsapp/components/ShopBillingTabs'
import { GreetingsTab } from '@/features/whatsapp/components/GreetingsTab'
import { ROUTES } from '@/constants/routes'
import { WhatsAppInbox } from '@/features/whatsapp/components/WhatsAppInbox'
import {
  STATUS_LABEL,
  STATUS_TONE,
  sampleFor,
  type WaAdminState,
  type WaCategory,
  type WaMessage,
  type WaPreset,
  type WaTemplate,
} from '@/features/whatsapp/types'

const KEY = ['admin', 'whatsapp'] as const
const NONE = '__none__'

const CATEGORY_LABEL: Record<WaCategory, string> = {
  utility: 'Order updates (utility)',
  authentication: 'Login codes',
  marketing: 'Shop offers (marketing)',
}

/** ₹12.50 — paise matter here, a message costs less than a rupee. */
function rs(amount: number, digits = 2): string {
  return amount.toLocaleString('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: digits, maximumFractionDigits: digits })
}

function copy(text: string) {
  void navigator.clipboard?.writeText(text)
  toast.success('Copied')
}

/**
 * Admin → WhatsApp, straight through Meta's Cloud API (no middleman): connect
 * the number, keep the message wallet and the money rules, make templates and
 * send them for approval, pick which template each automatic message uses,
 * and see every message with what it cost.
 */
const TAB_KEYS = ['wallet', 'greetings', 'shop-billing', 'shops', 'messages', 'inbox', 'templates', 'auto', 'connection'] as const
type WaTab = (typeof TAB_KEYS)[number]

export function AdminWhatsAppPage() {
  usePageTitle('WhatsApp')
  const qc = useQueryClient()
  const navigate = useNavigate()
  const { tab: tabParam } = useParams()
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: KEY,
    queryFn: () => apiClient.get<WaAdminState>('admin/whatsapp'),
  })
  const setState = (next: WaAdminState) => qc.setQueryData(KEY, next)

  if (isLoading) return <SkeletonList rows={4} />
  if (isError || !data) return <ErrorState onRetry={() => refetch()} />

  const approved = data.templates.filter((t) => t.status === 'APPROVED').length
  const s = data.settings
  const connected = s.enabled && s.tokenSet && s.phoneNumberId !== ''
  const w = data.wallet
  const tab: WaTab = (TAB_KEYS as readonly string[]).includes(tabParam ?? '') ? (tabParam as WaTab) : connected ? 'wallet' : 'connection'

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-[#25D366] text-white">
            <MessageCircle className="size-6" aria-hidden />
          </span>
          <div>
            <h1 className="text-title font-bold text-foreground">WhatsApp</h1>
            <p className="text-caption text-text-secondary">
              Order updates, login codes and shop offers on WhatsApp — straight from Meta, paid from your WhatsApp wallet.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge tone={connected ? 'success' : 'neutral'} size="md" className="gap-1.5">
            <span className={cn('size-2 rounded-full', connected ? 'bg-success' : 'bg-text-muted')} />
            {connected ? 'Connected' : s.tokenSet ? 'Switched off' : 'Not connected'}
          </Badge>
          {connected && (
            <Badge tone={s.autoMessages ? 'info' : 'neutral'} size="md">
              <Zap className="size-3.5" /> Auto messages {s.autoMessages ? 'on' : 'off'}
            </Badge>
          )}
        </div>
      </header>

      {connected && w.stopped && (
        <p className="flex items-start gap-2 rounded-xl bg-destructive/10 p-3 text-caption text-foreground">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden />
          The wallet is at its minimum ({rs(s.minBalance, 0)}), so paid messages are on hold. Free ones (replies within 24 hours) still go. Add money at Meta,
          then record it in the Wallet tab.
        </p>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Wallet balance" value={rs(w.balance)} tone={w.low ? 'danger' : undefined} hint={w.low ? 'Running low' : undefined} />
        <Stat
          label="Order updates left"
          value={w.messagesLeft.utility === null ? '—' : w.messagesLeft.utility.toLocaleString('en-IN')}
          hint={`${rs(w.prices.utility)} each`}
        />
        <Stat label="Spent this month" value={rs(w.month.spent)} hint={`${w.month.messages.toLocaleString('en-IN')} messages · ${w.month.free.toLocaleString('en-IN')} free`} />
        <Stat label="Paid today" value={w.today.paid.toLocaleString('en-IN')} hint={w.today.limit > 0 ? `of ${w.today.limit.toLocaleString('en-IN')} a day` : 'no daily limit'} />
      </div>

      <Tabs value={tab} onValueChange={(v) => navigate(v === 'wallet' ? ROUTES.admin.whatsapp : ROUTES.admin.whatsappTab(v), { replace: true })}>
        {/* On big screens the sidebar's WhatsApp menu does this job. */}
        <TabsList className="h-auto! flex-wrap lg:hidden">
          <TabsTrigger value="wallet">Meta wallet</TabsTrigger>
          <TabsTrigger value="greetings">Greetings</TabsTrigger>
          <TabsTrigger value="shop-billing">Shop prices & packs</TabsTrigger>
          <TabsTrigger value="shops">Shop balances</TabsTrigger>
          <TabsTrigger value="messages">Messages</TabsTrigger>
          <TabsTrigger value="inbox">
            Inbox
            {(data.inboxUnread ?? 0) > 0 && (
              <Badge tone="success" size="sm" className="ml-1.5">
                {data.inboxUnread}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="templates">Templates ({data.templates.length})</TabsTrigger>
          <TabsTrigger value="auto">Auto messages</TabsTrigger>
          <TabsTrigger value="connection">Connection</TabsTrigger>
        </TabsList>
        <TabsContent value="wallet" className="mt-4">
          <WalletTab state={data} onSaved={setState} />
        </TabsContent>
        <TabsContent value="greetings" className="mt-4">
          <GreetingsTab state={data} onChange={setState} />
        </TabsContent>
        <TabsContent value="shop-billing" className="mt-4">
          <ShopBillingTab />
        </TabsContent>
        <TabsContent value="shops" className="mt-4">
          <ShopBalancesTab />
        </TabsContent>
        <TabsContent value="connection" className="mt-4">
          <ConnectionTab state={data} onSaved={setState} />
        </TabsContent>
        <TabsContent value="templates" className="mt-4">
          <TemplatesTab state={data} onChange={setState} approved={approved} />
        </TabsContent>
        <TabsContent value="auto" className="mt-4">
          <AutoMessagesTab state={data} onSaved={setState} />
        </TabsContent>
        <TabsContent value="messages" className="mt-4">
          <MessagesTab />
        </TabsContent>
        <TabsContent value="inbox" className="mt-4">
          <WhatsAppInbox />
        </TabsContent>
      </Tabs>
    </div>
  )
}

function Stat({ label, value, tone, hint }: { label: string; value: string; tone?: 'danger'; hint?: string }) {
  return (
    <Card padding="md" className="space-y-0.5">
      <p className="text-small text-text-muted">{label}</p>
      <p className={cn('text-title font-bold', tone === 'danger' ? 'text-destructive' : 'text-foreground')}>{value}</p>
      {hint && <p className={cn('text-small', tone === 'danger' ? 'text-destructive' : 'text-text-muted')}>{hint}</p>}
    </Card>
  )
}

function useSaveSettings(onSaved: (s: WaAdminState) => void, message: string) {
  return useMutation({
    mutationFn: (body: Record<string, unknown>) => apiClient.put<WaAdminState>('admin/whatsapp', body),
    onSuccess: (res) => {
      onSaved(res)
      toast.success(message)
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : 'Could not save.'),
  })
}

/* ─── Wallet & savings ───────────────────────────────────────────────────── */

function WalletTab({ state, onSaved }: { state: WaAdminState; onSaved: (s: WaAdminState) => void }) {
  const w = state.wallet
  const s = state.settings
  const [mode, setMode] = useState<'add' | 'set'>('add')
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')

  const money = useMutation({
    mutationFn: () => apiClient.post<WaAdminState>('admin/whatsapp/wallet', { action: mode, amount: Number(amount), note: note || undefined }),
    onSuccess: (res) => {
      onSaved(res)
      setAmount('')
      setNote('')
      toast.success(mode === 'add' ? 'Money added to the wallet' : 'Balance updated')
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : 'Could not save.'),
  })

  const [rules, setRules] = useState(() => pickRules(s))
  useEffect(() => setRules(pickRules(s)), [s])
  const save = useSaveSettings(onSaved, 'Money rules saved')
  const dirty = JSON.stringify(rules) !== JSON.stringify(pickRules(s))
  const num = (key: keyof Omit<Rules, 'skipAppUsers' | 'rates'>, value: string) => setRules({ ...rules, [key]: value === '' ? 0 : Number(value) })

  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_380px]">
      <div className="space-y-4">
        <Card padding="lg" className="space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className={cn('grid size-11 shrink-0 place-items-center rounded-2xl', w.low ? 'bg-destructive/10 text-destructive' : 'bg-success-soft text-success')}>
                <Wallet className="size-6" aria-hidden />
              </span>
              <div>
                <p className="text-small text-text-muted">WhatsApp wallet</p>
                <p className={cn('text-display font-bold leading-tight', w.low ? 'text-destructive' : 'text-foreground')}>{rs(w.balance)}</p>
                <p className="text-small text-text-muted">
                  {rs(s.minBalance, 0)} is kept back · alert below {rs(s.lowBalanceAlert, 0)}
                </p>
              </div>
            </div>
            {w.stopped ? <Badge tone="danger">Paid messages on hold</Badge> : w.low ? <Badge tone="warning">Running low</Badge> : <Badge tone="success">OK</Badge>}
          </div>

          <div className="grid gap-2 sm:grid-cols-3">
            {(Object.keys(CATEGORY_LABEL) as WaCategory[]).map((c) => (
              <div key={c} className="rounded-xl bg-surface-muted p-3">
                <p className="text-small text-text-muted">{CATEGORY_LABEL[c]}</p>
                <p className="text-body-lg font-bold text-foreground">{w.messagesLeft[c] === null ? '—' : w.messagesLeft[c]!.toLocaleString('en-IN')} left</p>
                <p className="text-small text-text-muted">{rs(w.prices[c])} each, GST incl.</p>
              </div>
            ))}
          </div>

          <div className="space-y-2 rounded-xl border border-border p-3">
            <div className="flex gap-1.5">
              {(
                [
                  ['add', 'I added money at Meta'],
                  ['set', 'Match Meta’s balance'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setMode(key)}
                  className={cn(
                    'rounded-full px-3 py-1 text-small font-medium',
                    mode === key ? 'bg-primary text-primary-foreground' : 'bg-surface-muted text-text-secondary hover:text-foreground',
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-end gap-2">
              <div className="space-y-1">
                <Label htmlFor="wa-amount">{mode === 'add' ? 'Amount added (₹)' : 'Balance Meta shows (₹)'}</Label>
                <Input id="wa-amount" className="w-36" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))} placeholder="500" />
              </div>
              {mode === 'add' && (
                <div className="min-w-40 flex-1 space-y-1">
                  <Label htmlFor="wa-note">Note (optional)</Label>
                  <Input id="wa-note" value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} placeholder="UPI to Meta, 9 Dec" />
                </div>
              )}
              <Button size="md" disabled={amount === '' || Number.isNaN(Number(amount))} isLoading={money.isPending} onClick={() => money.mutate()}>
                {mode === 'add' ? 'Add to wallet' : 'Set balance'}
              </Button>
            </div>
            <p className="text-small text-text-muted">
              Meta keeps the real money (Meta Business → Billing). Record here what you add there; each message’s cost comes off by itself. Once in a while, match the balance to Meta’s.
            </p>
          </div>
        </Card>

        <Card padding="lg" className="space-y-3">
          <h2 className="text-body font-bold text-foreground">This month</h2>
          {Object.keys(w.month.byCategory).length === 0 ? (
            <p className="text-caption text-text-muted">No messages yet this month.</p>
          ) : (
            <div className="divide-y divide-border">
              {Object.entries(w.month.byCategory).map(([cat, row]) => (
                <div key={cat} className="flex items-center justify-between gap-2 py-2 text-caption">
                  <span className="text-foreground">{CATEGORY_LABEL[cat as WaCategory] ?? cat}</span>
                  <span className="text-text-secondary">
                    {row.messages.toLocaleString('en-IN')} sent · {(row.messages - row.paid).toLocaleString('en-IN')} free · <b className="text-foreground">{rs(row.spent)}</b>
                  </span>
                </div>
              ))}
            </div>
          )}
          {w.entries.length > 0 && (
            <>
              <h3 className="pt-2 text-caption font-semibold text-foreground">Wallet history</h3>
              <div className="divide-y divide-border">
                {w.entries.map((e, i) => (
                  <div key={i} className="flex items-center justify-between gap-2 py-2 text-caption">
                    <span className="min-w-0">
                      <span className="block truncate text-foreground">{e.note ?? (e.kind === 'topup' ? 'Money added' : 'Correction')}</span>
                      <span className="text-small text-text-muted">
                        {e.at && new Date(e.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}
                        {e.by ? ` · ${e.by}` : ''}
                      </span>
                    </span>
                    <span className={cn('shrink-0 font-semibold', e.amount < 0 ? 'text-destructive' : 'text-success')}>
                      {e.amount < 0 ? '−' : '+'}
                      {rs(Math.abs(e.amount))}
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </Card>
      </div>

      <Card padding="lg" className="space-y-4 self-start">
        <div className="flex items-start gap-2">
          <PiggyBank className="mt-0.5 size-5 text-primary" aria-hidden />
          <div>
            <h2 className="text-body font-bold text-foreground">Keep the bill small</h2>
            <p className="text-small text-text-muted">Rules every paid message must pass.</p>
          </div>
        </div>

        <label className="flex items-start justify-between gap-3">
          <span>
            <span className="block text-caption font-medium text-foreground">Skip people who have the app</span>
            <span className="block text-small text-text-muted">They already get a free push notification.</span>
          </span>
          <Switch checked={rules.skipAppUsers} onCheckedChange={(v) => setRules({ ...rules, skipAppUsers: v })} />
        </label>

        <div className="grid grid-cols-2 gap-3">
          <NumberField id="wa-daily" label="Paid messages a day (all)" value={rules.dailyLimit} onChange={(v) => num('dailyLimit', v)} hint="0 = no limit" />
          <NumberField id="wa-shop-daily" label="Per shop, a day" value={rules.shopDailyLimit} onChange={(v) => num('shopDailyLimit', v)} hint="Order updates" />
          <NumberField id="wa-min" label="Keep back (₹)" value={rules.minBalance} onChange={(v) => num('minBalance', v)} hint="Paid sends stop here" />
          <NumberField id="wa-low" label="Warn below (₹)" value={rules.lowBalanceAlert} onChange={(v) => num('lowBalanceAlert', v)} />
        </div>

        <div className="space-y-2">
          <p className="text-caption font-medium text-foreground">Meta’s price per message (₹, before GST)</p>
          <div className="grid grid-cols-3 gap-2">
            {(['utility', 'authentication', 'marketing'] as WaCategory[]).map((c) => (
              <NumberField
                key={c}
                id={`wa-rate-${c}`}
                label={c === 'utility' ? 'Utility' : c === 'authentication' ? 'Login code' : 'Marketing'}
                value={rules.rates[c]}
                step="0.0001"
                onChange={(v) => setRules({ ...rules, rates: { ...rules.rates, [c]: v === '' ? 0 : Number(v) } })}
              />
            ))}
          </div>
          <div className="w-28">
            <NumberField id="wa-gst" label="GST %" value={rules.gstPercent} onChange={(v) => num('gstPercent', v)} />
          </div>
          <p className="text-small text-text-muted">
            Only used to count messages left; each message’s real cost comes from Meta. Utility messages to someone who wrote to you in the last 24 hours are free.
          </p>
        </div>

        <div className="flex justify-end">
          <Button size="md" disabled={!dirty} isLoading={save.isPending} onClick={() => save.mutate(rules)}>
            Save rules
          </Button>
        </div>
      </Card>
    </div>
  )
}

type Rules = Pick<WaAdminState['settings'], 'skipAppUsers' | 'dailyLimit' | 'shopDailyLimit' | 'minBalance' | 'lowBalanceAlert' | 'rates' | 'gstPercent'>

function pickRules(s: WaAdminState['settings']): Rules {
  return {
    skipAppUsers: s.skipAppUsers,
    dailyLimit: s.dailyLimit,
    shopDailyLimit: s.shopDailyLimit,
    minBalance: s.minBalance,
    lowBalanceAlert: s.lowBalanceAlert,
    rates: { ...s.rates },
    gstPercent: s.gstPercent,
  }
}

function NumberField({
  id,
  label,
  value,
  onChange,
  hint,
  step = '1',
}: {
  id: string
  label: string
  value: number
  onChange: (v: string) => void
  hint?: string
  step?: string
}) {
  return (
    <div className="space-y-1">
      <Label htmlFor={id} className="text-small">
        {label}
      </Label>
      <Input id={id} type="number" min={0} step={step} value={value} onChange={(e) => onChange(e.target.value)} />
      {hint && <p className="text-small text-text-muted">{hint}</p>}
    </div>
  )
}

/* ─── Connection ─────────────────────────────────────────────────────────── */

function ConnectionTab({ state, onSaved }: { state: WaAdminState; onSaved: (s: WaAdminState) => void }) {
  const s = state.settings
  const [token, setToken] = useState('')
  const [appSecret, setAppSecret] = useState('')
  const [ids, setIds] = useState({ phoneNumberId: s.phoneNumberId, wabaId: s.wabaId, appId: s.appId, countryCode: s.countryCode })
  const [enabled, setEnabled] = useState(s.enabled)

  useEffect(() => {
    setEnabled(s.enabled)
    setIds({ phoneNumberId: s.phoneNumberId, wabaId: s.wabaId, appId: s.appId, countryCode: s.countryCode })
  }, [s.enabled, s.phoneNumberId, s.wabaId, s.appId, s.countryCode])

  const save = useMutation({
    mutationFn: (body: Record<string, unknown>) => apiClient.put<WaAdminState>('admin/whatsapp', body),
    onSuccess: (res) => {
      onSaved(res)
      setToken('')
      setAppSecret('')
      toast.success('WhatsApp settings saved')
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : 'Could not save.'),
  })
  const test = useMutation({
    mutationFn: () => apiClient.post<{ number: string | null; name: string | null; quality: string | null; limitTier: string | null }>('admin/whatsapp/test-connection'),
    onSuccess: (res) =>
      toast.success(
        `Connected${res.number ? ` — ${res.number}` : ''}`,
        [res.name, res.quality && `quality ${res.quality.toLowerCase()}`, res.limitTier && res.limitTier.replace('TIER_', '').toLowerCase() + ' a day'].filter(Boolean).join(' · '),
      ),
    onError: (e) => toast.error(e instanceof ApiError ? e.message : 'Could not reach WhatsApp.'),
  })
  const subscribe = useMutation({
    mutationFn: () => apiClient.post('admin/whatsapp/subscribe'),
    onSuccess: () => toast.success('Webhook events switched on'),
    onError: (e) => toast.error(e instanceof ApiError ? e.message : 'Could not subscribe.'),
  })

  const id = (key: keyof typeof ids, label: string, placeholder: string) => (
    <div className="space-y-1.5">
      <Label htmlFor={`wa-${key}`}>{label}</Label>
      <Input id={`wa-${key}`} inputMode="numeric" value={ids[key]} onChange={(e) => setIds({ ...ids, [key]: e.target.value.trim() })} placeholder={placeholder} />
    </div>
  )

  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_380px]">
      <Card padding="lg" className="space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-body-lg font-bold text-foreground">Meta WhatsApp Cloud API</h2>
            <p className="text-caption text-text-secondary">The token and app secret live encrypted on the server and are never shown again.</p>
          </div>
          <label className="flex items-center gap-2 text-caption font-medium">
            WhatsApp on
            <Switch checked={enabled} onCheckedChange={setEnabled} />
          </label>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="wa-token" className="flex items-center gap-1.5">
            <KeyRound className="size-4" aria-hidden /> Permanent access token
            {s.tokenSet && <Badge tone="success">Saved</Badge>}
          </Label>
          <PasswordInput
            id="wa-token"
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder={s.tokenSet ? 'Leave blank to keep the saved token' : 'System User token from Meta Business settings'}
            autoComplete="off"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="wa-secret" className="flex items-center gap-1.5">
            <ShieldCheck className="size-4" aria-hidden /> App secret {s.appSecretSet && <Badge tone="success">Saved</Badge>}
          </Label>
          <PasswordInput
            id="wa-secret"
            value={appSecret}
            onChange={(e) => setAppSecret(e.target.value)}
            placeholder={s.appSecretSet ? 'Leave blank to keep it' : 'Meta app → App settings → Basic → App secret'}
            autoComplete="off"
          />
          <p className="text-small text-text-muted">Proves webhook calls really come from Meta. Without it, delivery updates are refused.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {id('phoneNumberId', 'Phone number ID', '1383430401525653')}
          {id('wabaId', 'WhatsApp Business Account ID', '1080452131420166')}
          {id('appId', 'Meta App ID (for image templates)', '1660845965369167')}
          <div className="space-y-1.5">
            <Label htmlFor="wa-cc">Country code</Label>
            <Input id="wa-cc" className="w-28" value={ids.countryCode} onChange={(e) => setIds({ ...ids, countryCode: e.target.value })} />
          </div>
        </div>

        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="outline" size="md" leftIcon={<PlugZap className="size-4" />} disabled={!s.tokenSet} isLoading={test.isPending} onClick={() => test.mutate()}>
            Test connection
          </Button>
          <Button
            size="md"
            isLoading={save.isPending}
            onClick={() => save.mutate({ enabled, ...ids, token: token || undefined, appSecret: appSecret || undefined })}
          >
            Save
          </Button>
        </div>
      </Card>

      <Card padding="lg" className="space-y-3">
        <h2 className="flex items-center gap-1.5 text-body font-bold text-foreground">
          <Webhook className="size-4" aria-hidden /> Set up in Meta
        </h2>
        <ol className="list-decimal space-y-2 pl-4 text-caption text-text-secondary">
          <li>
            In <b>Meta Business settings → System users</b>, make a token for the app with <b>whatsapp_business_messaging</b> and{' '}
            <b>whatsapp_business_management</b>, and paste it here.
          </li>
          <li>
            In the Meta app open <b>WhatsApp → Configuration → Webhook</b>. Callback URL:
            <CopyLine value={state.webhookUrl} label="Copy webhook URL" />
            Verify token:
            <CopyLine value={s.verifyToken} label="Copy verify token" />
          </li>
          <li>
            Subscribe the webhook fields <b>messages</b> and <b>message_template_status_update</b>, then press:
            <Button
              variant="outline"
              size="sm"
              className="mt-1.5"
              leftIcon={<Webhook className="size-3.5" />}
              disabled={!s.tokenSet || !s.wabaId}
              isLoading={subscribe.isPending}
              onClick={() => subscribe.mutate()}
            >
              Connect webhook to this account
            </Button>
          </li>
          <li>
            Add a payment method or money in <b>Meta Business → Billing</b>, then record it in <b>Wallet & savings</b>.
          </li>
          <li>Templates tab: send the ready-made ones for approval (Login code, order updates).</li>
        </ol>
      </Card>
    </div>
  )
}

function CopyLine({ value, label }: { value: string; label: string }) {
  return (
    <span className="my-1.5 flex items-center gap-1 rounded-lg bg-surface-muted p-2 font-mono text-[11px] text-foreground">
      <span className="min-w-0 flex-1 break-all">{value}</span>
      <Button variant="ghost" size="icon" className="size-7 shrink-0" aria-label={label} onClick={() => copy(value)}>
        <Copy className="size-3.5" />
      </Button>
    </span>
  )
}

/* ─── Templates ──────────────────────────────────────────────────────────── */

function TemplatesTab({ state, onChange, approved }: { state: WaAdminState; onChange: (s: WaAdminState) => void; approved: number }) {
  const [editorOpen, setEditorOpen] = useState(false)
  const [preset, setPreset] = useState<WaPreset | null>(null)
  const [otpPreset, setOtpPreset] = useState<WaPreset | null>(null)
  const [setup, setSetup] = useState<WaTemplate | null>(null)
  const [removing, setRemoving] = useState<WaTemplate | null>(null)
  const [filter, setFilter] = useState<'all' | 'shops' | 'APPROVED' | 'waiting'>('all')

  const sync = useMutation({
    mutationFn: () => apiClient.post<WaAdminState & { sync: { added: number; updated: number } }>('admin/whatsapp/sync'),
    onSuccess: (res) => {
      onChange(res)
      toast.success('Synced with WhatsApp', `${res.sync.added} new, ${res.sync.updated} updated.`)
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : 'Could not sync.'),
  })
  const remove = useMutation({
    mutationFn: (id: string) => apiClient.delete<WaAdminState>(`admin/whatsapp/templates/${id}`),
    onSuccess: (res) => {
      onChange(res)
      setRemoving(null)
      toast.success('Template removed from Listee')
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : 'Could not remove.'),
  })
  // A login-code template: Meta writes its words, so it goes straight in.
  const createOtp = useMutation({
    mutationFn: (p: WaPreset) => apiClient.post<WaTemplate>('admin/whatsapp/templates', { name: p.name, displayName: p.title, category: 'AUTHENTICATION', language: 'en' }),
    onSuccess: (t) => {
      replace(t)
      setOtpPreset(null)
      toast.success('Sent to WhatsApp for approval')
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : 'Could not send.'),
  })

  const replace = (t: WaTemplate) => {
    const exists = state.templates.some((x) => x.id === t.id)
    onChange({ ...state, templates: exists ? state.templates.map((x) => (x.id === t.id ? t : x)) : [t, ...state.templates] })
  }

  const usedNames = new Set(state.templates.map((t) => t.name))
  const presets = state.presets.filter((p) => !usedNames.has(p.name))
  const list = state.templates.filter((t) =>
    filter === 'all' ? true : filter === 'shops' ? t.forShops : filter === 'APPROVED' ? t.status === 'APPROVED' : t.status !== 'APPROVED' && t.status !== 'REJECTED',
  )

  if (!state.settings.tokenSet) {
    return (
      <Card padding="lg" className="text-center text-caption text-text-secondary">
        Connect WhatsApp first (Connection tab) to make and sync templates.
      </Card>
    )
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-caption text-text-secondary">
          {approved} approved of {state.templates.length}. Approval status updates by itself through the webhook, or press Sync.
        </p>
        <div className="flex gap-2">
          <Button variant="outline" size="md" leftIcon={<RefreshCw className={cn('size-4', sync.isPending && 'animate-spin')} />} disabled={sync.isPending} onClick={() => sync.mutate()}>
            Sync from WhatsApp
          </Button>
          <Button
            size="md"
            leftIcon={<Plus className="size-4" />}
            onClick={() => {
              setPreset(null)
              setEditorOpen(true)
            }}
          >
            New template
          </Button>
        </div>
      </div>

      {presets.length > 0 && (
        <section className="space-y-2">
          <h2 className="flex items-center gap-1.5 text-body font-semibold text-foreground">
            <Sparkles className="size-4 text-primary" aria-hidden /> Ready-made templates
          </h2>
          <p className="text-small text-text-muted">One tap opens it filled in — check the words, then send it for approval.</p>
          <div className="flex gap-3 overflow-x-auto pb-2">
            {presets.map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => {
                  if (p.category === 'AUTHENTICATION') {
                    setOtpPreset(p)
                    return
                  }
                  setPreset(p)
                  setEditorOpen(true)
                }}
                className="w-56 shrink-0 rounded-2xl border border-border bg-surface p-3 text-left transition-colors hover:border-primary hover:bg-primary-soft/40"
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="text-caption font-semibold text-foreground">{p.title}</span>
                  <Badge tone={p.forShops ? 'primary' : 'info'}>{p.forShops ? 'For shops' : p.category === 'AUTHENTICATION' ? 'Login' : p.greeting ? 'Greeting' : 'Auto'}</Badge>
                </span>
                <span className="mt-1.5 line-clamp-3 block whitespace-pre-line text-small text-text-muted">{p.body}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      <section className="space-y-3">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['all', 'All'],
              ['APPROVED', 'Approved'],
              ['waiting', 'Waiting'],
              ['shops', 'For shops'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={cn(
                'rounded-full px-3 py-1 text-small font-medium',
                filter === key ? 'bg-primary text-primary-foreground' : 'bg-surface-muted text-text-secondary hover:text-foreground',
              )}
            >
              {label}
            </button>
          ))}
        </div>

        {list.length === 0 ? (
          <Card padding="lg" className="text-center text-caption text-text-muted">
            No templates here yet. Use a ready-made one above, make a new one, or sync from WhatsApp.
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {list.map((t) => (
              <Card key={t.id} padding="md" className="flex flex-col gap-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-caption font-semibold text-foreground">{t.displayName}</p>
                    <p className="truncate font-mono text-[11px] text-text-muted">{t.name}</p>
                  </div>
                  <Badge tone={STATUS_TONE[t.status] ?? 'neutral'} className="shrink-0">
                    {t.status === 'APPROVED' ? <Check className="size-3" /> : t.status === 'REJECTED' ? <AlertTriangle className="size-3" /> : <Clock className="size-3" />}
                    {STATUS_LABEL[t.status] ?? t.status}
                  </Badge>
                </div>
                <div className="flex flex-wrap gap-1">
                  <Badge tone={t.category === 'MARKETING' ? 'premium' : t.category === 'AUTHENTICATION' ? 'info' : 'secondary'}>{t.category.toLowerCase()}</Badge>
                  <Badge tone="neutral">{rs(state.wallet.prices[t.category.toLowerCase() as WaCategory] ?? 0)} / msg</Badge>
                  {t.forShops && (
                    <Badge tone="primary">
                      <Store className="size-3" /> For shops
                    </Badge>
                  )}
                  {Object.entries(state.settings.events)
                    .filter(([, id]) => id === t.id)
                    .map(([ev]) => (
                      <Badge key={ev} tone="info">
                        <Zap className="size-3" /> {state.events.find((e) => e.key === ev)?.label ?? ev}
                      </Badge>
                    ))}
                </div>
                <WhatsAppPreview
                  className="text-[12px]"
                  headerFormat={t.headerFormat}
                  header={t.header}
                  headerValue={t.variables.header ? sampleFor(t.variables.header, state.sources) : undefined}
                  headerImageUrl={t.headerMediaUrl}
                  body={t.body}
                  values={t.variables.body.map((v) => sampleFor(v, state.sources))}
                  footer={t.footer}
                  buttons={t.buttons}
                  shopName="Sharma Sweets"
                />
                {t.status === 'REJECTED' && t.rejectionReason && <p className="text-small text-destructive">Reason: {t.rejectionReason}</p>}
                <div className="mt-auto flex justify-end gap-1">
                  <Button variant="ghost" size="sm" leftIcon={<Trash2 className="size-4" />} onClick={() => setRemoving(t)}>
                    Remove
                  </Button>
                  <Button variant="outline" size="sm" leftIcon={<Settings2 className="size-4" />} onClick={() => setSetup(t)}>
                    Set up
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>

      <TemplateEditorSheet open={editorOpen} onOpenChange={setEditorOpen} state={state} preset={preset} onCreated={replace} />
      <TemplateSetupSheet
        template={setup}
        state={state}
        onOpenChange={(open) => !open && setSetup(null)}
        onSaved={(t) => {
          replace(t)
          setSetup(t)
        }}
      />
      <ConfirmationDialog
        open={otpPreset !== null}
        onOpenChange={(open) => !open && setOtpPreset(null)}
        title="Send the login-code template for approval?"
        description="WhatsApp writes the words itself: “123456 is your verification code. For your security, do not share this code.” with a Copy code button. Approval usually takes minutes."
        confirmLabel="Send for approval"
        isLoading={createOtp.isPending}
        onConfirm={() => otpPreset && createOtp.mutate(otpPreset)}
      />
      <ConfirmationDialog
        open={removing !== null}
        onOpenChange={(open) => !open && setRemoving(null)}
        title={`Remove ${removing?.displayName ?? ''}?`}
        description="It stops being used on Listee (automatic messages and shop offers). It stays on your WhatsApp account; Sync brings it back."
        confirmLabel="Remove"
        isLoading={remove.isPending}
        onConfirm={() => removing && remove.mutate(removing.id)}
      />
    </div>
  )
}

/* ─── Auto messages ──────────────────────────────────────────────────────── */

function AutoMessagesTab({ state, onSaved }: { state: WaAdminState; onSaved: (s: WaAdminState) => void }) {
  const [events, setEvents] = useState<Record<string, string>>(state.settings.events)
  useEffect(() => setEvents(state.settings.events), [state.settings.events])

  const save = useSaveSettings(onSaved, 'Automatic messages saved')
  const toggle = useSaveSettings(onSaved, 'Saved')

  const approved = state.templates.filter((t) => t.status === 'APPROVED')
  const dirty = JSON.stringify(events) !== JSON.stringify(state.settings.events)
  const auto = state.settings.autoMessages

  return (
    <Card padding="lg" className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-border p-3">
        <div>
          <h2 className="text-body-lg font-bold text-foreground">Send automatic WhatsApp messages</h2>
          <p className="text-caption text-text-secondary">
            Order updates to customers and the new-order alert to shops. Off = only the free app notifications go. Login codes are not affected.
          </p>
        </div>
        <Switch
          checked={auto}
          disabled={toggle.isPending}
          onCheckedChange={(v) => toggle.mutate({ autoMessages: v })}
          aria-label="Send automatic WhatsApp messages"
        />
      </div>

      {!state.settings.enabled && (
        <p className="rounded-xl bg-warning-soft p-3 text-caption text-foreground">WhatsApp is switched off (Connection tab) — nothing goes out until it is on.</p>
      )}
      <p className="text-caption text-text-secondary">
        Pick an approved template for each one. Each order update costs about {rs(state.wallet.prices.utility)} (free if the customer wrote to you in the last 24
        hours). People with the Listee app are skipped while that saving is on (Wallet & savings).
      </p>

      <div className="divide-y divide-border">
        {state.events.map((ev) => {
          const options = approved.filter((t) => (ev.key === 'otp' ? t.category === 'AUTHENTICATION' : t.category !== 'AUTHENTICATION'))
          const current = events[ev.key]
          const missing = current && !approved.some((t) => t.id === current)
          return (
            <div key={ev.key} className={cn('grid gap-2 py-3 sm:grid-cols-[1fr_280px] sm:items-center', !auto && ev.key !== 'otp' && 'opacity-60')}>
              <div>
                <p className="flex items-center gap-2 text-caption font-semibold text-foreground">
                  {ev.label}
                  <Badge tone={ev.to === 'shop' ? 'secondary' : 'neutral'}>to {ev.to}</Badge>
                  {ev.key === 'otp' && <Badge tone="info">always on</Badge>}
                </p>
                <p className="text-small text-text-muted">{ev.hint}</p>
                {missing && <p className="text-small text-destructive">The chosen template is not approved, so this is not sending.</p>}
              </div>
              <Select
                value={current ?? NONE}
                onValueChange={(v) => {
                  const next = { ...events }
                  if (v === NONE) delete next[ev.key]
                  else next[ev.key] = v
                  setEvents(next)
                }}
              >
                <SelectTrigger aria-label={ev.label}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>Off — app notification only</SelectItem>
                  {options.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.displayName}
                    </SelectItem>
                  ))}
                  {missing && current && (
                    <SelectItem value={current}>{state.templates.find((t) => t.id === current)?.displayName ?? 'Removed template'}</SelectItem>
                  )}
                </SelectContent>
              </Select>
            </div>
          )
        })}
      </div>

      <div className="flex justify-end">
        <Button size="md" disabled={!dirty} isLoading={save.isPending} onClick={() => save.mutate({ events })}>
          Save automatic messages
        </Button>
      </div>
    </Card>
  )
}

/* ─── Messages ───────────────────────────────────────────────────────────── */

const MESSAGE_TONE: Record<WaMessage['status'], 'neutral' | 'info' | 'success' | 'danger'> = {
  queued: 'neutral',
  sent: 'info',
  delivered: 'success',
  read: 'success',
  failed: 'danger',
}

const PURPOSE_LABEL: Record<string, string> = {
  campaign: 'Shop offer',
  broadcast: 'Greeting from Listee',
  otp: 'Login code',
  test: 'Test',
  order_placed_owner: 'New order → shop',
  order_placed: 'Order placed',
  order_accepted: 'Order accepted',
  order_ready: 'Order ready',
  order_completed: 'Order completed',
  order_cancelled: 'Order cancelled',
  order_payment: 'Payment request',
  order_receipt: 'Paid bill',
  shop_test: 'Shop test',
  welcome: 'Vendor welcome',
}

function MessagesTab() {
  const [status, setStatus] = useState('all')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  useEffect(() => setPage(1), [status, search])

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['admin', 'whatsapp', 'messages', status, search, page],
    queryFn: () =>
      apiClient.get<{ messages: WaMessage[]; page: number; lastPage: number; total: number }>('admin/whatsapp/messages', {
        query: { status: status === 'all' ? undefined : status, search: search || undefined, page },
      }),
    placeholderData: (prev) => prev,
  })

  return (
    <Card padding="md" className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger className="h-9 w-40" aria-label="Status">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="sent">Sent</SelectItem>
            <SelectItem value="delivered">Delivered</SelectItem>
            <SelectItem value="read">Read</SelectItem>
            <SelectItem value="failed">Failed</SelectItem>
          </SelectContent>
        </Select>
        <Input className="h-9 w-48" inputMode="tel" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search number" aria-label="Search number" />
        {isFetching && <Spinner size={16} label="Loading" />}
        <span className="ml-auto text-small text-text-muted">{data?.total ?? 0} messages</span>
      </div>

      {isLoading ? (
        <SkeletonList rows={5} />
      ) : !data || data.messages.length === 0 ? (
        <p className="py-8 text-center text-caption text-text-muted">No messages yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-caption">
            <thead className="text-small text-text-muted">
              <tr className="border-b border-border">
                <th className="py-2 pr-3 font-medium">When</th>
                <th className="py-2 pr-3 font-medium">To</th>
                <th className="py-2 pr-3 font-medium">What</th>
                <th className="py-2 pr-3 font-medium">Shop</th>
                <th className="py-2 pr-3 text-right font-medium">Cost</th>
                <th className="py-2 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {data.messages.map((m) => (
                <tr key={m.id} className="align-top">
                  <td className="whitespace-nowrap py-2 pr-3 text-text-secondary">
                    {m.createdAt && new Date(m.createdAt).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}
                  </td>
                  <td className="py-2 pr-3 font-mono">{m.phone}</td>
                  <td className="py-2 pr-3">
                    <p className="font-medium text-foreground">{PURPOSE_LABEL[m.purpose] ?? m.purpose}</p>
                    <p className="text-small text-text-muted">{m.template}</p>
                  </td>
                  <td className="py-2 pr-3 text-text-secondary">{m.business ?? '—'}</td>
                  <td className="whitespace-nowrap py-2 pr-3 text-right">
                    {m.status === 'failed' ? (
                      <span className="text-text-muted">—</span>
                    ) : m.cost > 0 ? (
                      <span className="text-foreground">{rs(m.cost)}</span>
                    ) : (
                      <Badge tone="success">free</Badge>
                    )}
                    {(m.shopCharge ?? 0) > 0 && <span className="block text-small text-success">shop paid {rs(m.shopCharge ?? 0)}</span>}
                  </td>
                  <td className="py-2">
                    <Badge tone={MESSAGE_TONE[m.status]}>
                      {m.status === 'read' && <CheckCheck className="size-3" />}
                      {m.status}
                    </Badge>
                    {m.error && <p className="mt-1 max-w-56 text-small text-destructive">{m.error}</p>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {data && data.lastPage > 1 && (
        <div className="flex items-center justify-end gap-2">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            Previous
          </Button>
          <span className="text-small text-text-muted">
            {data.page} / {data.lastPage}
          </span>
          <Button variant="outline" size="sm" disabled={page >= data.lastPage} onClick={() => setPage(page + 1)}>
            Next
          </Button>
        </div>
      )}
    </Card>
  )
}
