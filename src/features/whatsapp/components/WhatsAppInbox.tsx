import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, ArrowLeft, Check, CheckCheck, Clock, FileText, Image as ImageIcon, MapPin, Send, Store, User } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { SkeletonList } from '@/components/feedback/skeletons'
import { Spinner } from '@/components/feedback/Spinner'
import { apiClient, getAuthToken } from '@/services/apiClient'
import { apiConfig } from '@/config/api.config'
import { toast } from '@/utils/toast'
import { ApiError } from '@/types/api'
import { cn } from '@/utils/cn'

interface Who {
  name: string | null
  waName: string | null
  role: string | null
  shop: string | null
}

interface Conversation {
  phone: string
  who: Who | null
  unread: number
  last: { at: string; direction: 'in' | 'out'; text: string; status?: string } | null
  lastAt: string | null
  windowOpen: boolean
}

interface ThreadItem {
  id: string
  direction: 'in' | 'out'
  type: string
  body: string | null
  mediaId?: string | null
  mime?: string | null
  template?: string | null
  purpose?: string
  business?: string | null
  status?: 'queued' | 'sent' | 'delivered' | 'read' | 'failed'
  error?: string | null
  at: string
}

interface Thread {
  phone: string
  who: Who | null
  windowOpen: boolean
  windowClosesAt: string | null
  items: ThreadItem[]
  unreadTotal: number
}

const ROLE_LABEL: Record<string, string> = {
  business_owner: 'Shop owner',
  customer: 'Customer',
  staff: 'Staff',
  admin: 'Admin',
}

const PURPOSE_LABEL: Record<string, string> = {
  vendor_welcome: 'Vendor welcome',
  otp: 'PIN reset code',
  test: 'Test',
  campaign: 'Shop offer',
  reply: 'Reply',
}

function when(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  const today = new Date()
  const sameDay = d.toDateString() === today.toDateString()
  return sameDay
    ? d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })
    : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) + ' ' + d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })
}

function title(phone: string, who: Who | null): string {
  return who?.name || who?.waName || `+91 ${phone.slice(0, 5)} ${phone.slice(5)}`
}

function StatusTick({ status }: { status?: ThreadItem['status'] }) {
  if (status === 'read') return <CheckCheck className="size-3.5 text-info" aria-label="Read" />
  if (status === 'delivered') return <CheckCheck className="size-3.5" aria-label="Delivered" />
  if (status === 'sent') return <Check className="size-3.5" aria-label="Sent" />
  if (status === 'failed') return <AlertTriangle className="size-3.5 text-destructive" aria-label="Failed" />
  return <Clock className="size-3.5" aria-label="Sending" />
}

/** A photo someone sent: fetched with the admin's token, shown from memory. */
function MediaImage({ id }: { id: string }) {
  const [src, setSrc] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let url: string | null = null
    const base = apiConfig.baseUrl.endsWith('/') ? apiConfig.baseUrl : `${apiConfig.baseUrl}/`
    fetch(`${base}admin/whatsapp/media/${encodeURIComponent(id)}`, { headers: { Authorization: `Bearer ${getAuthToken() ?? ''}` } })
      .then((r) => (r.ok ? r.blob() : Promise.reject(new Error('failed'))))
      .then((b) => {
        url = URL.createObjectURL(b)
        setSrc(url)
      })
      .catch(() => setFailed(true))
    return () => {
      if (url) URL.revokeObjectURL(url)
    }
  }, [id])
  if (failed) return <p className="text-small text-text-muted">Photo could not be loaded (Meta keeps files for about 30 days).</p>
  if (!src) return <Spinner size={16} label="Loading photo" />
  return (
    <a href={src} target="_blank" rel="noreferrer">
      <img src={src} alt="Photo sent on WhatsApp" className="max-h-64 rounded-lg object-cover" />
    </a>
  )
}

function Bubble({ item }: { item: ThreadItem }) {
  const out = item.direction === 'out'
  const icon =
    item.type === 'image' ? <ImageIcon className="size-4" aria-hidden /> : item.type === 'location' ? <MapPin className="size-4" aria-hidden /> : item.type !== 'text' && item.type !== 'template' && item.type !== 'button' && item.type !== 'interactive' ? <FileText className="size-4" aria-hidden /> : null

  return (
    <div className={cn('flex', out ? 'justify-end' : 'justify-start')}>
      <div
        className={cn(
          'max-w-[85%] space-y-1 rounded-2xl px-3 py-2 text-caption shadow-soft sm:max-w-[70%]',
          out ? 'rounded-br-sm bg-success-soft text-foreground' : 'rounded-bl-sm bg-surface text-foreground',
          item.status === 'failed' && 'ring-1 ring-destructive/40',
        )}
      >
        {out && item.type === 'template' && (
          <p className="text-small font-semibold text-success">
            {PURPOSE_LABEL[item.purpose ?? ''] ?? item.template ?? 'Template'}
            {item.business ? ` · ${item.business}` : ''}
          </p>
        )}
        {item.type === 'image' && item.mediaId && <MediaImage id={item.mediaId} />}
        {(item.body || icon) && (
          <p className="flex items-start gap-1.5 whitespace-pre-wrap break-words">
            {icon && item.type !== 'image' && <span className="mt-0.5 shrink-0 text-text-muted">{icon}</span>}
            <span>{item.body ?? (item.type === 'template' ? item.template : `[${item.type}]`)}</span>
          </p>
        )}
        {!item.body && item.type === 'template' && !item.template && <p className="text-text-muted">Template message</p>}
        {item.error && <p className="text-small text-destructive">{item.error}</p>}
        <p className={cn('flex items-center gap-1 text-small text-text-muted', out && 'justify-end')}>
          {when(item.at)}
          {out && <StatusTick status={item.status} />}
        </p>
      </div>
    </div>
  )
}

function ThreadView({ phone, onBack }: { phone: string; onBack: () => void }) {
  const qc = useQueryClient()
  const [text, setText] = useState('')
  const end = useRef<HTMLDivElement>(null)

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'whatsapp', 'inbox', 'thread', phone],
    queryFn: () => apiClient.get<Thread>(`admin/whatsapp/inbox/${phone}`),
    refetchInterval: 15000,
  })

  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' })
  }, [data?.items.length])

  useEffect(() => {
    // Opening it marked it read: refresh the list and the tab badge.
    if (data) {
      qc.invalidateQueries({ queryKey: ['admin', 'whatsapp', 'inbox', 'list'] })
      qc.setQueryData(['admin', 'whatsapp'], (old: unknown) => (old && typeof old === 'object' ? { ...old, inboxUnread: data.unreadTotal } : old))
    }
  }, [data, qc])

  const reply = useMutation({
    mutationFn: () => apiClient.post(`admin/whatsapp/inbox/${phone}/reply`, { text: text.trim() }),
    onSuccess: () => {
      setText('')
      qc.invalidateQueries({ queryKey: ['admin', 'whatsapp', 'inbox'] })
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : 'Could not send.'),
  })

  const who = data?.who ?? null

  return (
    <div className="flex h-full min-h-[480px] flex-col">
      <div className="flex items-center gap-2 border-b border-border p-3">
        <button type="button" onClick={onBack} className="rounded-lg p-1.5 hover:bg-surface-muted lg:hidden" aria-label="Back to conversations">
          <ArrowLeft className="size-5" />
        </button>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold text-foreground">{title(phone, who)}</p>
          <p className="flex flex-wrap items-center gap-x-2 text-small text-text-muted">
            <span>+91 {phone}</span>
            {who?.role && (
              <span className="inline-flex items-center gap-1">
                <User className="size-3" aria-hidden />
                {ROLE_LABEL[who.role] ?? who.role}
              </span>
            )}
            {who?.shop && (
              <span className="inline-flex items-center gap-1">
                <Store className="size-3" aria-hidden />
                {who.shop}
              </span>
            )}
          </p>
        </div>
        <a href={`https://wa.me/91${phone}`} target="_blank" rel="noreferrer" className="text-small text-primary hover:underline">
          Open in WhatsApp
        </a>
      </div>

      <div className="flex-1 space-y-2 overflow-y-auto bg-surface-muted/50 p-3" style={{ maxHeight: 520 }}>
        {isLoading ? (
          <SkeletonList rows={4} />
        ) : !data || data.items.length === 0 ? (
          <p className="py-10 text-center text-caption text-text-muted">No messages yet.</p>
        ) : (
          data.items.map((item) => <Bubble key={item.id} item={item} />)
        )}
        <div ref={end} />
      </div>

      <div className="space-y-2 border-t border-border p-3">
        {data && !data.windowOpen ? (
          <p className="flex items-start gap-2 rounded-xl bg-warning-soft p-2.5 text-small text-foreground">
            <Clock className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
            {data.windowClosesAt
              ? 'More than 24 hours since they last wrote. WhatsApp only allows a template now: send one from the Templates tab → Test.'
              : 'They have not written to Listee yet. WhatsApp only allows a template: send one from the Templates tab → Test.'}
          </p>
        ) : (
          data?.windowClosesAt && (
            <p className="text-small text-text-muted">Free replies until {when(data.windowClosesAt)}.</p>
          )
        )}
        <form
          className="flex items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            if (text.trim()) reply.mutate()
          }}
        >
          <Textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                if (text.trim() && data?.windowOpen) reply.mutate()
              }
            }}
            rows={2}
            maxLength={4000}
            placeholder={data?.windowOpen ? 'Type a reply… (Enter to send)' : 'Replies open when they write to Listee'}
            disabled={!data?.windowOpen || reply.isPending}
            aria-label="Reply"
            className="min-h-0 flex-1 resize-none"
          />
          <Button type="submit" size="sm" disabled={!data?.windowOpen || !text.trim()} isLoading={reply.isPending} leftIcon={<Send className="size-4" aria-hidden />}>
            Send
          </Button>
        </form>
      </div>
    </div>
  )
}

/** Admin → WhatsApp → Inbox: one conversation per number. */
export function WhatsAppInbox() {
  const [search, setSearch] = useState('')
  const [unreadOnly, setUnreadOnly] = useState(false)
  const [page, setPage] = useState(1)
  const [open, setOpen] = useState<string | null>(null)
  useEffect(() => setPage(1), [search, unreadOnly])

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['admin', 'whatsapp', 'inbox', 'list', search, unreadOnly, page],
    queryFn: () =>
      apiClient.get<{ conversations: Conversation[]; page: number; lastPage: number; total: number; unreadTotal: number }>('admin/whatsapp/inbox', {
        query: { search: search || undefined, unread: unreadOnly ? 1 : undefined, page },
      }),
    placeholderData: (prev) => prev,
    refetchInterval: 20000,
  })

  return (
    <Card padding="none" className="overflow-hidden">
      <div className="grid lg:grid-cols-[340px_1fr]">
        <div className={cn('border-border lg:border-r', open && 'hidden lg:block')}>
          <div className="space-y-2 border-b border-border p-3">
            <Input className="h-9" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, shop or number" aria-label="Search conversations" />
            <label className="flex items-center gap-2 text-small text-text-secondary">
              <Switch checked={unreadOnly} onCheckedChange={setUnreadOnly} aria-label="Only unread" />
              Only unread
              {isFetching && <Spinner size={14} label="Loading" />}
              <span className="ml-auto">{data?.total ?? 0} chats</span>
            </label>
          </div>

          {isLoading ? (
            <div className="p-3">
              <SkeletonList rows={6} />
            </div>
          ) : !data || data.conversations.length === 0 ? (
            <p className="p-6 text-center text-caption text-text-muted">
              {search || unreadOnly ? 'No chats match.' : 'No messages yet. When someone writes to your WhatsApp number, it shows here.'}
            </p>
          ) : (
            <ul className="max-h-[600px] divide-y divide-border overflow-y-auto">
              {data.conversations.map((c) => (
                <li key={c.phone}>
                  <button
                    type="button"
                    onClick={() => setOpen(c.phone)}
                    className={cn('flex w-full items-start gap-3 p-3 text-left hover:bg-surface-muted', open === c.phone && 'bg-primary-soft/60')}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className={cn('truncate text-caption text-foreground', c.unread > 0 && 'font-semibold')}>{title(c.phone, c.who)}</p>
                        <span className="ml-auto shrink-0 text-small text-text-muted">{when(c.lastAt)}</span>
                      </div>
                      {c.who?.shop && <p className="truncate text-small text-text-muted">{c.who.shop}</p>}
                      <div className="flex items-center gap-1.5">
                        {c.last?.direction === 'out' && <StatusTick status={c.last.status as ThreadItem['status']} />}
                        <p className={cn('truncate text-small', c.unread > 0 ? 'text-foreground' : 'text-text-muted')}>{c.last?.text ?? ''}</p>
                        {c.unread > 0 && (
                          <Badge tone="success" size="sm" className="ml-auto shrink-0">
                            {c.unread}
                          </Badge>
                        )}
                      </div>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}

          {data && data.lastPage > 1 && (
            <div className="flex items-center justify-between border-t border-border p-2 text-small">
              <Button variant="ghost" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                Newer
              </Button>
              <span className="text-text-muted">
                {page} / {data.lastPage}
              </span>
              <Button variant="ghost" size="sm" disabled={page >= data.lastPage} onClick={() => setPage((p) => p + 1)}>
                Older
              </Button>
            </div>
          )}
        </div>

        <div className={cn(!open && 'hidden lg:block')}>
          {open ? (
            <ThreadView key={open} phone={open} onBack={() => setOpen(null)} />
          ) : (
            <div className="flex h-full min-h-[480px] items-center justify-center p-6 text-center text-caption text-text-muted">
              Pick a chat to read it and reply.
            </div>
          )}
        </div>
      </div>
    </Card>
  )
}
