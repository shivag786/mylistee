import { Button } from '@/components/ui/button'

/** Turns the pages of a list that starts with the newest. */
export function NewerOlder({ current, last, onPage }: { current: number; last: number; onPage: (page: number) => void }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <Button variant="outline" size="sm" disabled={current <= 1} onClick={() => onPage(current - 1)}>
        Newer
      </Button>
      <span className="text-caption text-text-secondary">
        {current} of {last}
      </span>
      <Button variant="outline" size="sm" disabled={current >= last} onClick={() => onPage(current + 1)}>
        Older
      </Button>
    </div>
  )
}
