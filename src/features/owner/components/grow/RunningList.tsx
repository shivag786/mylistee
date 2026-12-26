import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { CircleStop, Clock, Pencil, Users } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { ConfirmationDialog } from '@/components/feedback/ConfirmationDialog'
import { useGrowStop } from '@/features/owner/hooks/useGrow'
import type { GrowStopType } from '@/features/owner/services/growService'
import { untilLabel } from './growTime'

export interface RunningRow {
  type: GrowStopType
  id: string
  name: string
  /** One short line under the name: items, price, code. */
  sub?: string | null
  /** "12 orders · ₹2,400", "Won 8 times". */
  used: string
  endsAt: string | null
  /** For one that waits: "Starts 28 Dec, 3 pm", instead of its end. */
  starts?: string
  /** False while it waits for its hour or start day. */
  live?: boolean
}

/** What is running now, with how many people used it, a red Stop, and Edit where it can be changed. */
export function RunningList({
  rows,
  empty,
  onEdit,
}: {
  rows: RunningRow[]
  empty: string
  onEdit?: (row: RunningRow) => void
}) {
  const stop = useGrowStop()
  const [confirm, setConfirm] = useState<RunningRow | null>(null)

  if (rows.length === 0) {
    return (
      <p className="rounded-card border border-dashed border-border px-4 py-3 text-caption text-text-secondary">
        {empty}
      </p>
    )
  }

  return (
    <>
      <ul className="grid gap-3 sm:grid-cols-2">
        <AnimatePresence initial={false}>
          {rows.map((r) => (
            <motion.li
              key={`${r.type}-${r.id}`}
              layout
              className="min-w-0"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96 }}
            >
              <Card
                padding="md"
                className="flex h-full flex-col gap-2 border-l-0 ring-2 ring-success/40"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="break-words text-body font-bold leading-tight text-foreground">
                      {r.name}
                    </p>
                    {r.sub && <p className="text-caption text-text-secondary">{r.sub}</p>}
                  </div>
                  <Badge tone={r.live === false ? 'warning' : 'success'}>
                    {r.live === false ? 'Waiting' : 'Running'}
                  </Badge>
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-caption text-text-secondary">
                  <span className="inline-flex items-center gap-1 font-semibold text-foreground">
                    <Users className="size-4" aria-hidden />
                    {r.used}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="size-4" aria-hidden />
                    {r.starts ?? (r.type === 'prize' && !r.endsAt ? 'Every day' : untilLabel(r.endsAt))}
                  </span>
                </div>
                <div className="mt-auto flex gap-2">
                  {onEdit && (
                    <Button
                      variant="outline"
                      size="sm"
                      leftIcon={<Pencil className="size-4" />}
                      aria-label={`Edit ${r.name}`}
                      onClick={() => onEdit(r)}
                    >
                      Edit
                    </Button>
                  )}
                  <Button
                    variant="danger"
                    size="sm"
                    leftIcon={<CircleStop className="size-4" />}
                    onClick={() => setConfirm(r)}
                  >
                    Stop
                  </Button>
                </div>
              </Card>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
      <ConfirmationDialog
        open={confirm !== null}
        onOpenChange={(o) => !o && setConfirm(null)}
        title={`Stop “${confirm?.name ?? ''}”?`}
        description="Customers stop seeing it right away. You can start a new one any time."
        confirmLabel="Stop it"
        destructive
        isLoading={stop.isPending}
        onConfirm={() => {
          if (!confirm) return
          stop.mutate({ type: confirm.type, id: confirm.id }, { onSettled: () => setConfirm(null) })
        }}
      />
    </>
  )
}
