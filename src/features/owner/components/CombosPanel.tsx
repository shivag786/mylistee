import { useState } from 'react'
import { Plus, Layers } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/feedback/Spinner'
import { ErrorState } from '@/components/feedback/ErrorState'
import { EmptyState } from '@/components/feedback/EmptyState'
import { Stagger, StaggerItem } from '@/components/motion/Stagger'
import { ComboCard } from './ComboCard'
import { ComboBuilder } from './ComboBuilder'
import { useBackSteps } from '@/hooks/useBackSteps'
import { useProgressiveReveal } from '@/hooks/useProgressiveReveal'
import { useCombos, useComboActions } from '../hooks/useCombos'
import { toast } from '@/utils/toast'
import { ApiError } from '@/types/api'
import { MESSAGES } from '@/constants/messages'
import type { Combo } from '../comboTypes'

/** Combos tab on the Products page (Phase 7.3). */
export function CombosPanel() {
  const { data, isLoading, isError, refetch } = useCombos()
  const { update } = useComboActions()

  const [builderOpen, setBuilderOpen] = useState(false)
  const [editing, setEditing] = useState<Combo | null>(null)
  // Back closes the combo being made or changed, the same as Cancel.
  useBackSteps(Number(builderOpen), () => setBuilderOpen(false))

  const combos = data ?? []
  const { visible, hasMore, sentinelRef } = useProgressiveReveal(combos, 12)

  function openCreate() {
    setEditing(null)
    setBuilderOpen(true)
  }

  function toggleVisible(combo: Combo, value: boolean) {
    update.mutate(
      { id: combo.id, values: { is_visible: value } },
      { onError: (err) => toast.error(err instanceof ApiError ? err.message : MESSAGES.errors.generic) },
    )
  }

  if (isLoading) {
    return (
      <div className="flex min-h-[40dvh] items-center justify-center">
        <Spinner size={32} label="Loading combos" />
      </div>
    )
  }
  if (isError) return <ErrorState onRetry={() => void refetch()} />

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button leftIcon={<Plus className="size-5" />} onClick={openCreate}>
          Create combo
        </Button>
      </div>

      {combos.length === 0 ? (
        <EmptyState
          icon={<Layers className="size-7" />}
          title="No combos yet"
          description="Bundle 2–3 products at a special price to boost order value."
          actionLabel="Create combo"
          onAction={openCreate}
        />
      ) : (
        <>
          <Stagger className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
            {visible.map((combo) => (
              <StaggerItem key={combo.id}>
                <ComboCard
                  combo={combo}
                  onEdit={(c) => {
                    setEditing(c)
                    setBuilderOpen(true)
                  }}
                  onToggleVisible={toggleVisible}
                  busy={update.isPending}
                />
              </StaggerItem>
            ))}
          </Stagger>
          {hasMore && (
            <div ref={sentinelRef} className="flex justify-center py-6">
              <Spinner size={22} label="Loading more combos" />
            </div>
          )}
        </>
      )}

      <ComboBuilder open={builderOpen} onOpenChange={setBuilderOpen} combo={editing} />
    </div>
  )
}
