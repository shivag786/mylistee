import { useState, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'framer-motion'
import { AlertTriangle, Plus, RefreshCw, Sparkles, X } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { SkeletonList } from '@/components/feedback/skeletons'
import { ErrorState } from '@/components/feedback/ErrorState'
import { toast } from '@/utils/toast'
import { ApiError } from '@/types/api'
import { cn } from '@/utils/cn'
import { MESSAGES } from '@/constants/messages'
import { growKeys } from '@/features/owner/hooks/useGrow'
import {
  aiAdvisorService,
  type AdvisorState,
  type AdvisorSuggestion,
} from '@/features/owner/services/aiAdvisorService'
import { StarterIdeasNote } from '@/features/owner/components/StarterIdeasNote'
import { UntilPicker } from './UntilPicker'
import { dayFromToday, rupees, untilDate, type UntilChoice } from './growTime'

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

function IdeaCard({ idea, queryKey }: { idea: AdvisorSuggestion; queryKey: string[] }) {
  const qc = useQueryClient()
  const [choice, setChoice] = useState<UntilChoice>('today')
  const [date, setDate] = useState(dayFromToday(2))
  const tone = TONE[toneOf(idea)]
  const price = priceLine(idea)

  const done = () => {
    void qc.invalidateQueries({ queryKey })
    void qc.invalidateQueries({ queryKey: growKeys.summary })
  }
  const start = useMutation({
    mutationFn: () => aiAdvisorService.approve(idea.id, { until: untilDate(choice, date) }),
    onSuccess: (s) => {
      toast.success(s.result?.summary ?? 'Started')
      done()
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : MESSAGES.errors.generic),
  })
  const dismiss = useMutation({
    mutationFn: () => aiAdvisorService.dismiss(idea.id),
    onSuccess: done,
    onError: (err) => toast.error(err instanceof ApiError ? err.message : MESSAGES.errors.generic),
  })

  return (
    <Card padding="md" className={cn('flex h-full flex-col gap-2', tone.ring)}>
      <div className="flex items-center justify-between gap-2">
        <span
          className={cn(
            'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-small font-bold',
            tone.pill,
          )}
        >
          <span className={cn('size-2 rounded-full', tone.dot)} aria-hidden />
          {tone.label}
        </span>
        <button
          type="button"
          aria-label="Not now"
          onClick={() => dismiss.mutate()}
          disabled={dismiss.isPending}
          className="grid size-9 place-items-center rounded-full text-text-muted hover:bg-surface-muted"
        >
          <X className="size-4" aria-hidden />
        </button>
      </div>
      <p className="text-body font-extrabold text-foreground">{idea.title}</p>
      {idea.products.length > 0 && (
        <p className="text-caption text-text-secondary">
          {idea.products.map((p) => p.name).join(' + ')}
        </p>
      )}
      {idea.message && <p className="text-caption italic text-text-secondary">“{idea.message}”</p>}
      {idea.details.expectedImpact && (
        <p className="text-small font-semibold text-success">{idea.details.expectedImpact}</p>
      )}
      <UntilPicker
        name={idea.title}
        choice={choice}
        date={date}
        onChange={(c, d) => {
          setChoice(c)
          setDate(d)
        }}
      />
      <div className="mt-auto flex items-center justify-between gap-3 pt-1">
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
        <Button
          variant={tone.button as 'success' | 'primary' | 'danger'}
          isLoading={start.isPending}
          onClick={() => start.mutate()}
        >
          Start
        </Button>
      </div>
    </Card>
  )
}
