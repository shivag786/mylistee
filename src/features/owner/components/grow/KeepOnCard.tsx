import { Repeat } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useKeepOn } from '@/features/owner/hooks/useGrow'
import type { AnyGame } from '@/features/games/types'
import { tillLabel } from './growTime'

/** Something started with an end date: one tap keeps it running every day. */
export function KeepOnCard({ game, endsAt }: { game: AnyGame; endsAt: string }) {
  const keep = useKeepOn()
  return (
    <div className="flex flex-col gap-3 rounded-card bg-warning-soft px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-body font-bold text-foreground">
        This runs only {tillLabel(endsAt)}. Keep it on every day?
      </p>
      <Button
        className="shrink-0"
        leftIcon={<Repeat className="size-4" />}
        isLoading={keep.isPending}
        onClick={() => keep.mutate(game)}
      >
        Run every day
      </Button>
    </div>
  )
}
