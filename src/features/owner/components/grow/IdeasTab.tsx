import { useState, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'framer-motion'
import { AlertTriangle, Check, Pencil, Plus, RefreshCw, Sparkles } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { SkeletonList } from '@/components/feedback/skeletons'
import { ErrorState } from '@/components/feedback/ErrorState'
import { toast } from '@/utils/toast'
import { ApiError } from '@/types/api'
import { cn } from '@/utils/cn'
import { MESSAGES } from '@/constants/messages'
import { growKeys } from '@/features/owner/hooks/useGrow'
import {
  aiAdvisorService,
  type AdvisorEdits,
  type AdvisorState,
  type AdvisorSuggestion,
} from '@/features/owner/services/aiAdvisorService'
import { StarterIdeasNote } from '@/features/owner/components/StarterIdeasNote'
import { RunForPicker } from './RunForPicker'
import { endTime, rupees, withNumber, type RunFor } from './growTime'

type Kind = 'combo' | 'offer'

const NOUN: Record<Kind, string> = { combo: 'combo', offer: 'offer' }

/** Colour = what to start first. Judged by how much of the price it gives away. */
type Tone = 'green' | 'blue' | 'red'
const TONE: Record<
  Tone,
  { label: string; ring: string; pill: string; dot: string; button: string }
> = {
  green: {
    label: 'Start this first',
    ring: 'ring-2 ring-success',
    pill: 'bg-success-soft text-success',
    dot: 'bg-success',
    button: 'success',
  },
  blue: {
    label: 'Good idea',
    ring: 'ring-1 ring-info/50',
    pill: 'bg-info-soft text-info',
    dot: 'bg-info',
    button: 'primary',
  },
  red: {
    label: 'Careful: low profit',
    ring: 'ring-1 ring-destructive/50',
    pill: 'bg-destructive-soft text-destructive',
    dot: 'bg-destructive',
    button: 'danger',
  },
}

function giveAway(s: AdvisorSuggestion): number {
  const d = s.details
  const v = Number(d.value ?? 0)
  const total = Number(d.itemsTotal ?? 0)
  if (s.type === 'percent' || s.type === 'happy_hour') return v
  if (s.type === 'combo') return total > 0 ? (1 - v / total) * 100 : 0
  if (s.type === 'bogo') return d.buyQty && d.getQty ? (d.getQty / (d.buyQty + d.getQty)) * 100 : 0
  if (s.type === 'flat')
    return total > 0 ? (v / total) * 100 : d.minOrder ? (v / d.minOrder) * 100 : 20
  return 0
}

function toneOf(s: AdvisorSuggestion): Tone {
  const pct = giveAway(s)
  if (pct >= 25) return 'red'
  if (pct <= 15) return 'green'
  return 'blue'
}

function priceLine(s: AdvisorSuggestion): { now: string; was?: string } {
  const d = s.details
  const v = Number(d.value ?? 0)
  switch (s.type) {
    case 'combo':
      return { now: rupees(v), was: d.itemsTotal ? rupees(d.itemsTotal) : undefined }
    case 'flat':
      return { now: `${rupees(v)} off`, was: d.minOrder ? `on ${rupees(d.minOrder)}+` : undefined }
    case 'bogo':
      return { now: `Buy ${d.buyQty ?? 1} get ${d.getQty ?? 1}` }
    default:
      return {
        now: `${v}% off`,
        was: d.timeFrom && d.timeTo ? `${d.timeFrom}–${d.timeTo}` : undefined,
      }
  }
}

interface IdeasTabProps {
  kind: Kind
  /** The running list for this tab. */
  running: ReactNode
  /** Something already runs, so the empty card must not say "your first". */
  hasRunning: boolean
  /** "Make one yourself": the combo builder or the promotion form. */
  onManual: () => void
}

/**
 * One Grow tab (combos or offers): what is running, then AI ideas of that sort.
 * Ideas are asked per tab and stay until started or dismissed; asking again
 * replaces only this tab's waiting ideas.
 */
export function IdeasTab({ kind, running, hasRunning, onManual }: IdeasTabProps) {
  const qc = useQueryClient()
  const key = ['owner', 'ai-advisor', kind]
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: key,
    queryFn: () => aiAdvisorService.get(kind),
  })
  // Why the last ask failed (too few orders, AI busy…): shown until the next try.
  const [problem, setProblem] = useState<string | null>(null)

  const ask = useMutation({
    mutationFn: () => aiAdvisorService.refresh(kind),
    onMutate: () => setProblem(null),
    onSuccess: (res) => {
      toast.success(`${res.suggestions.length} new ${NOUN[kind]} ideas`)
      // Combos and offers share the starter ideas, so the other tab's count changes too.
      void qc.invalidateQueries({ queryKey: ['owner', 'ai-advisor'] })
    },
    onError: (err) => setProblem(err instanceof ApiError ? err.message : MESSAGES.errors.generic),
  })

  // No sales yet and the starter ideas are used up: only real bills bring more.
  const locked = Boolean(data?.starter?.active && data.starter.left === 0)

  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <h2 className="text-body-lg font-bold text-foreground">Running now</h2>
        {running}
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="inline-flex items-center gap-2 text-body-lg font-bold text-foreground">
            <Sparkles className="size-5 text-primary" aria-hidden /> AI {NOUN[kind]} ideas
          </h2>
          {/* With no ideas the empty card carries both buttons. */}
          {data && data.suggestions.length > 0 && (
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                leftIcon={<Plus className="size-4" />}
                onClick={onManual}
              >
                Make one yourself
              </Button>
              {data.available && data.inPlan && !locked && (
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<RefreshCw className={cn('size-4', ask.isPending && 'animate-spin')} />}
                  isLoading={ask.isPending}
                  disabled={data.refreshesLeft === 0}
                  onClick={() => ask.mutate()}
                >
                  {data.starter?.active
                    ? `More ideas (${data.starter.left} left)`
                    : `New ideas (${data.refreshesLeft} left today)`}
                </Button>
              )}
            </div>
          )}
        </div>

        {data?.available && data.inPlan && data.starter && (
          <StarterIdeasNote starter={data.starter} kind={kind} />
        )}

        {problem && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-card bg-warning-soft px-4 py-3 text-caption font-medium text-foreground"
          >
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
            <span>{problem}</span>
          </div>
        )}

        {isLoading ? (
          <SkeletonList rows={2} />
        ) : isError || !data ? (
          <ErrorState onRetry={() => void refetch()} />
        ) : data.suggestions.length === 0 ? (
          <NoIdeas
            kind={kind}
            data={data}
            hasRunning={hasRunning}
            asking={ask.isPending}
            onAsk={() => ask.mutate()}
            onManual={onManual}
          />
        ) : (
          <ul className="grid gap-4 md:grid-cols-2">
            <AnimatePresence initial={false}>
              {data.suggestions.map((s) => (
                <motion.li
                  key={s.id}
                  layout
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                >
                  <IdeaCard idea={s} queryKey={key} />
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        )}
      </section>
    </div>
  )
}

/** Never an empty screen: a big ask button, or why AI can't help and the manual way. */
function NoIdeas({
  kind,
  data,
  asking,
  onAsk,
  onManual,
  hasRunning,
}: {
  kind: Kind
  data: AdvisorState
  hasRunning: boolean
  asking: boolean
  onAsk: () => void
  onManual: () => void
}) {
  const blocked = !data.inPlan
    ? 'AI ideas are not in your plan. You can still make one yourself in a minute.'
    : !data.available
      ? 'AI ideas are switched off right now. You can still make one yourself in a minute.'
      : null

  const starter = data.starter?.active ? data.starter : null
  const locked = starter?.left === 0

  return (
    <Card padding="lg" className="flex flex-col items-center gap-3 text-center">
      <span className="grid size-14 place-items-center rounded-full bg-primary-soft text-primary">
        <Sparkles className="size-7" aria-hidden />
      </span>
      <p className="text-body-lg font-bold text-foreground">
        {blocked || locked ? `Make ${hasRunning ? 'another' : 'your first'} ${NOUN[kind]}` : `Get ready-made ${NOUN[kind]} ideas`}
      </p>
      <p className="max-w-md text-caption text-text-secondary">
        {blocked ??
          (locked
            ? 'More AI ideas open after a few bills. You can still make one yourself in a minute.'
            : starter
              ? 'AI looks at your menu and prices and gives you a few to start with.'
              : kind === 'combo'
                ? 'AI looks at your menu and what sells together, and gives you combos with the price already set.'
                : 'AI looks at your sales and slow hours, and gives you offers that bring people in without hurting profit.')}
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        {!blocked && !locked && (
          <Button
            size="lg"
            leftIcon={<Sparkles className="size-5" />}
            isLoading={asking}
            disabled={data.refreshesLeft === 0}
            onClick={onAsk}
          >
            Get AI {NOUN[kind]} ideas
          </Button>
        )}
        <Button
          size="lg"
          variant={blocked || locked ? 'primary' : 'outline'}
          leftIcon={<Plus className="size-5" />}
          onClick={onManual}
        >
          Make one yourself
        </Button>
      </div>
      {!blocked && !locked && data.refreshesLeft === 0 && (
        <p className="text-small text-text-muted">
          You have asked 3 times today. New ideas come tomorrow.
        </p>
      )}
    </Card>
  )
}

/** What the number of an idea is, for the edit box; null when it has none. */
function valueLabel(type: string): string | null {
  if (type === 'combo') return 'Combo price ₹'
  if (type === 'flat') return '₹ off'
  return type === 'bogo' ? null : '% off'
}

/** One AI idea: Approve starts it for the chosen time, Edit changes it first, Not now puts it away. */
function IdeaCard({ idea, queryKey }: { idea: AdvisorSuggestion; queryKey: string[] }) {
  const qc = useQueryClient()
  const [choice, setChoice] = useState<RunFor>('24')
  const [custom, setCustom] = useState('')
  const [editing, setEditing] = useState(false)
  const [value, setValue] = useState(String(idea.details.value ?? ''))
  const number = valueLabel(idea.type)
  const was = Number(idea.details.value)
  // Null until the owner types in it; words they left alone follow the new price.
  const [ownTitle, setTitle] = useState<string | null>(null)
  const [ownMessage, setMessage] = useState<string | null>(null)
  const title = ownTitle ?? withNumber(idea.title, was, Number(value))
  const message = ownMessage ?? withNumber(idea.message ?? '', was, Number(value))
  // Only what the owner changed is sent: the server does the same with the rest.
  const edits: AdvisorEdits = {
    ...(ownTitle !== null && { title: title.trim() }),
    ...(ownMessage !== null && { message: message.trim() || null }),
    ...(number && Number(value) !== was && { value: Number(value) }),
  }
  const changed = Object.keys(edits).length > 0
  const ready = title.trim() !== '' && (!number || Number(value) > 0) && endTime(choice, custom) !== null
  const tone = TONE[toneOf({ ...idea, details: { ...idea.details, ...(number && { value: Number(value) }) } })]
  const price = priceLine({ ...idea, details: { ...idea.details, ...(number && { value: Number(value) }) } })

  const done = () => {
    void qc.invalidateQueries({ queryKey })
    void qc.invalidateQueries({ queryKey: growKeys.summary })
  }
  const start = useMutation({
    mutationFn: (endsAt: Date) => aiAdvisorService.approve(idea.id, { ...edits, endsAt: endsAt.toISOString() }),
    onSuccess: (s) => {
      toast.success(s.result?.summary ?? 'Started')
      // The safety limits changed what the owner typed: say so.
      if (changed) s.details.adjustments?.forEach((note) => toast.info(note))
      done()
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.reason : MESSAGES.errors.generic),
  })
  const dismiss = useMutation({
    mutationFn: () => aiAdvisorService.dismiss(idea.id),
    onSuccess: done,
    onError: (err) => toast.error(err instanceof ApiError ? err.reason : MESSAGES.errors.generic),
  })

  return (
    <Card padding="md" className={cn('flex h-full flex-col gap-2', tone.ring)}>
      <span
        className={cn(
          'inline-flex items-center gap-1.5 self-start rounded-full px-2.5 py-1 text-small font-bold',
          tone.pill,
        )}
      >
        <span className={cn('size-2 rounded-full', tone.dot)} aria-hidden />
        {tone.label}
      </span>
      {!editing && <p className="text-body font-extrabold text-foreground">{title}</p>}
      {idea.products.length > 0 && (
        <p className="text-caption text-text-secondary">
          {idea.products.map((p) => p.name).join(' + ')}
        </p>
      )}
      {editing ? (
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-3 rounded-xl bg-surface-muted p-3"
        >
          <div className="space-y-1">
            <Label htmlFor={`title-${idea.id}`}>Name</Label>
            <Input id={`title-${idea.id}`} className="h-11" value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} />
          </div>
          {number && (
            <div className="space-y-1">
              <Label htmlFor={`value-${idea.id}`}>{number}</Label>
              <Input id={`value-${idea.id}`} className="h-11" type="number" inputMode="decimal" min={1} value={value} onChange={(e) => setValue(e.target.value)} />
            </div>
          )}
          <div className="space-y-1">
            <Label htmlFor={`message-${idea.id}`}>Message to customers</Label>
            <Input id={`message-${idea.id}`} className="h-11" value={message} maxLength={300} onChange={(e) => setMessage(e.target.value)} />
          </div>
        </motion.div>
      ) : (
        message && <p className="text-caption italic text-text-secondary">“{message}”</p>
      )}
      {idea.details.expectedImpact && (
        <p className="text-small font-semibold text-success">{idea.details.expectedImpact}</p>
      )}
      <p className="flex items-baseline gap-2">
        <span className="text-body-lg font-extrabold text-foreground">{price.now}</span>
        {price.was && (
          <span
            className={cn(
              'text-caption text-text-muted',
              idea.type === 'combo' && 'line-through',
            )}
          >
            {price.was}
          </span>
        )}
      </p>
      <div className="mt-auto space-y-3">
        <RunForPicker
          name={idea.title}
          choice={choice}
          custom={custom}
          onChange={(c, t) => {
            setChoice(c)
            setCustom(t)
          }}
        />
        <div className="grid grid-cols-[1.4fr_1fr_1fr] gap-2">
          <Button
            variant={tone.button as 'success' | 'primary' | 'danger'}
            className="px-2"
            leftIcon={<Check className="size-4" />}
            isLoading={start.isPending}
            disabled={!ready || dismiss.isPending}
            onClick={() => {
              // Counted from the press, not from when the card was drawn.
              const end = endTime(choice, custom)
              if (end) start.mutate(end)
            }}
          >
            Approve
          </Button>
          <Button
            variant="outline"
            className="px-2"
            leftIcon={<Pencil className="size-4" />}
            aria-expanded={editing}
            disabled={start.isPending}
            onClick={() => setEditing((v) => !v)}
          >
            {editing ? 'Done' : 'Edit'}
          </Button>
          <Button
            variant="ghost"
            className="whitespace-nowrap px-2"
            isLoading={dismiss.isPending}
            disabled={start.isPending}
            onClick={() => dismiss.mutate()}
          >
            Not now
          </Button>
        </div>
      </div>
    </Card>
  )
}
