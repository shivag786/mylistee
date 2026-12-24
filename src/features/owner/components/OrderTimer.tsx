/**
 * The making-time timer on an order card: pick minutes when accepting, then a
 * live countdown (red and one ring once it runs late), +5 min, and Ready.
 * Also the "added by the customer" box with its own kitchen ticket.
 */
import { useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { apiClient } from '@/services/apiClient'
import { Check, X, Plus, ChefHat, Printer, PlusCircle, Ban } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { toast } from '@/utils/toast'
import { ApiError } from '@/types/api'
import { MESSAGES } from '@/constants/messages'
import { beep } from '@/utils/beep'
import { getOrderSound } from '../orderSound'
import { useAddTime, useKitchenStatus } from '../hooks/useOrders'
import { useKotFor, usePrintOrder } from '@/features/pos/usePrintOrder'
import type { Order } from '../orderTypes'
import { cn } from '@/utils/cn'
import { CancelKotAsk } from './CancelKotAsk'
import { mmss, useNow } from '../timer'

const errorText = (err: unknown) => (err instanceof ApiError ? err.message : MESSAGES.errors.generic)

const ACCEPT_CHOICES = [10, 15, 20, 30]

/** New order: pick the minutes (the shop's usual time pre-picked) and accept. */
export function AcceptWithTimer({
  order,
  defaultMinutes,
  busy,
  onAccept,
  onReject,
  showMinutes = true,
}: {
  order: Order
  defaultMinutes: number
  /** Off (timer hidden in Settings): just Accept, with the shop's usual minutes. */
  showMinutes?: boolean
  busy?: boolean
  onAccept: (minutes: number) => void
  onReject: () => void
}) {
  const choices = ACCEPT_CHOICES.includes(defaultMinutes)
    ? ACCEPT_CHOICES
    : [...ACCEPT_CHOICES, defaultMinutes].sort((a, b) => a - b).slice(-4)
  const [minutes, setMinutes] = useState(defaultMinutes)
  useEffect(() => setMinutes(defaultMinutes), [defaultMinutes])
  const pickup = order.pickupAt ? new Date(order.pickupAt) : null

  return (
    <div className="space-y-2">
      {pickup && (
        <p className="rounded-lg bg-info-soft px-2.5 py-1.5 text-small font-semibold text-info">
          Customer picks up at{' '}
          {pickup.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' })}
        </p>
      )}
      {showMinutes && (
      <div>
        <p className="mb-1 text-small font-semibold text-text-secondary">Ready in (minutes)</p>
        <div role="radiogroup" aria-label="Ready in" className="grid grid-cols-4 gap-1.5">
          {choices.map((m) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={minutes === m}
              onClick={() => setMinutes(m)}
              className={cn(
                'h-10 rounded-lg border text-caption font-bold transition-colors',
                minutes === m ? 'border-2 border-primary bg-primary-soft text-primary' : 'border-border bg-surface hover:bg-surface-muted',
              )}
            >
              {m}
            </button>
          ))}
        </div>
      </div>
      )}
      <div className="flex gap-2">
        <Button
          size="sm"
          variant="success"
          className="flex-[2] font-extrabold"
          leftIcon={<Check className="size-4" />}
          onClick={() => onAccept(minutes)}
          disabled={busy}
        >
          {showMinutes ? `Accept · ${minutes} min` : 'Accept'}
        </Button>
        <Button
          size="sm"
          variant="outline"
          className="flex-1 border-red-200 bg-red-50 text-red-600 hover:bg-red-100"
          leftIcon={<X className="size-4" />}
          onClick={onReject}
          disabled={busy}
        >
          Reject
        </Button>
      </div>
    </div>
  )
}

/** Orders that have rung once already for running late (this visit). */
const rungLate = new Set<string>()

/** The live countdown while the food is being made, with +5 min and Ready. */
export function TimerPanel({ order, lateRing, compact = false }: { order: Order; lateRing: boolean; compact?: boolean }) {
  const making = (order.status === 'confirmed' || order.status === 'paid') && order.kitchenStatus !== 'ready' && Boolean(order.readyBy)
  const now = useNow(making && !compact)
  const addTime = useAddTime()
  const kitchen = useKitchenStatus()
  if (!making || !order.readyBy) return null

  // Timer switched off: only "Ready" (it tells the customer), no countdown.
  if (compact) {
    return (
      <Button
        size="sm"
        variant="outline"
        fullWidth
        leftIcon={<ChefHat className="size-4" />}
        isLoading={kitchen.isPending}
        onClick={() =>
          kitchen.mutate(
            { id: order.id, status: 'ready' },
            { onSuccess: () => toast.success(`#${order.token} is ready. The customer has been told.`), onError: (e) => toast.error(errorText(e)) },
          )
        }
      >
        Food ready
      </Button>
    )
  }

  const end = new Date(order.readyBy).getTime()
  const left = end - now
  const late = left < 0
  const totalMs = Math.max(60_000, (order.prepMinutes ?? 15) * 60_000)
  const done = Math.min(100, Math.max(0, ((totalMs - left) / totalMs) * 100))

  return (
    <div className={cn('space-y-2 rounded-xl border p-2.5', late ? 'border-destructive/50 bg-destructive/10' : 'border-border bg-surface-muted')}>
      <LateRing id={order.id} late={late} on={lateRing} />
      <div className="flex items-center gap-3">
        <span className={cn('font-mono text-3xl font-extrabold tabular-nums', late ? 'text-destructive' : 'text-primary')}>
          {mmss(left)}
        </span>
        <span className={cn('text-small leading-tight', late ? 'font-semibold text-destructive' : 'text-text-secondary')}>
          {late ? `Late · over ${order.prepMinutes ?? ''} min` : `left of ${order.prepMinutes ?? ''} min`}
          <br />
          {late ? 'customer is waiting' : 'customer sees this'}
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-border" aria-hidden>
        <div className={cn('h-full rounded-full', late ? 'bg-destructive' : 'bg-primary')} style={{ width: `${done}%` }} />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Button
          size="sm"
          variant="outline"
          leftIcon={<Plus className="size-4" />}
          isLoading={addTime.isPending}
          onClick={() =>
            addTime.mutate(
              { id: order.id, minutes: 5 },
              { onSuccess: () => toast.success('5 more minutes. The customer has been told.'), onError: (e) => toast.error(errorText(e)) },
            )
          }
        >
          5 min
        </Button>
        <Button
          size="sm"
          leftIcon={<ChefHat className="size-4" />}
          isLoading={kitchen.isPending}
          onClick={() =>
            kitchen.mutate(
              { id: order.id, status: 'ready' },
              { onSuccess: () => toast.success(`#${order.token} is ready. The customer has been told.`), onError: (e) => toast.error(errorText(e)) },
            )
          }
        >
          Ready
        </Button>
      </div>
    </div>
  )
}

/** Rings once when an order's time runs out (when the shop wants that). */
function LateRing({ id, late, on }: { id: string; late: boolean; on: boolean }) {
  useEffect(() => {
    if (!late || !on || rungLate.has(id)) return
    rungLate.add(id)
    if (getOrderSound()) beep()
  }, [id, late, on])
  return null
}

function alreadyPrinted(key: string): boolean {
  try {
    return localStorage.getItem(key) === '1'
  } catch {
    return false
  }
}

/**
 * What changed after the kitchen had the order. Added food: violet, with its
 * own ticket (printed once). Food cancelled: red, "do not make", until the
 * kitchen taps OK; its ticket never prints by itself, the orange label asks.
 */
export function AddedItems({ order }: { order: Order }) {
  const print = usePrintOrder()
  const kotFor = useKotFor()
  const qc = useQueryClient()
  const [noting, setNoting] = useState(false)
  const added = (order.kitchenChanges ?? []).filter((c) => c.quantity > 0)
  const removed = (order.kitchenChanges ?? []).filter((c) => c.quantity < 0)
  const key = `listee.kot-added.${order.id}.${order.kitchenUpdatedAt ?? ''}`
  const printedRef = useRef(false)

  useEffect(() => {
    if (added.length === 0 || printedRef.current) return
    if (alreadyPrinted(key) || !kotFor(order)) return
    printedRef.current = true
    try {
      localStorage.setItem(key, '1')
    } catch {
      // Private mode: may print again after a reload.
    }
    void print(order, 'kot-added')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, added.length])

  async function noted() {
    setNoting(true)
    try {
      await apiClient.post(`business/orders/${order.id}/kitchen/seen`)
      await qc.invalidateQueries({ queryKey: ['owner'] })
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : MESSAGES.errors.generic)
    } finally {
      setNoting(false)
    }
  }

  // The orange label asks, or was answered: no second Print here.
  const asked = (order.cancelledItems ?? []).at(-1)?.kot != null
  if (added.length + removed.length === 0) return <CancelKotAsk order={order} />
  return (
    <div className="space-y-2">
      <CancelKotAsk order={order} />
      {removed.length > 0 && (
        <div className="space-y-1.5 rounded-xl border-2 border-red-500 bg-red-50 p-2.5 text-caption dark:bg-red-950/40" role="alert">
          <p className="flex items-center gap-1.5 font-extrabold text-red-700 dark:text-red-300">
            <Ban className="size-4" aria-hidden /> Cancelled — do not make
          </p>
          <ul className="space-y-0.5">
            {removed.map((c, i) => (
              <li key={i} className="font-bold text-red-800 line-through decoration-2 dark:text-red-200">
                {-c.quantity} × {c.name}
                {c.addons?.length ? <span className="font-normal"> · {c.addons.join(', ')}</span> : null}
              </li>
            ))}
          </ul>
          <div className={cn('grid gap-1.5', !asked && 'grid-cols-2')}>
            {!asked && (
              <Button size="sm" variant="outline" leftIcon={<Printer className="size-4" />} onClick={() => void print(order, 'kot-cancel')}>
                Print
              </Button>
            )}
            <Button size="sm" className="bg-red-600 text-white hover:bg-red-700" isLoading={noting} leftIcon={<Check className="size-4" />} onClick={() => void noted()}>
              OK, read
            </Button>
          </div>
        </div>
      )}
      {added.length > 0 && (
        <div className="space-y-1.5 rounded-xl border-2 border-violet-400 bg-violet-50 p-2.5 text-caption dark:bg-violet-950/40">
          <p className="flex items-center gap-1.5 font-bold text-violet-800 dark:text-violet-200">
            <PlusCircle className="size-4" aria-hidden /> Added{order.kotCount && order.kotCount > 1 ? ` · KOT ${order.kotCount}` : ''}
          </p>
          <ul className="space-y-0.5">
            {added.map((c, i) => (
              <li key={i} className="font-semibold text-foreground">
                +{c.quantity} × {c.name}
                {c.addons?.length ? <span className="font-normal text-text-secondary"> · {c.addons.join(', ')}</span> : null}
              </li>
            ))}
          </ul>
          <Button size="sm" variant="outline" fullWidth leftIcon={<Printer className="size-4" />} onClick={() => void print(order, 'kot-added')}>
            Print KOT for added items
          </Button>
        </div>
      )}
    </div>
  )
}
