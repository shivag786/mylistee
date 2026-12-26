import type { ReactNode } from 'react'
import { cn } from '@/utils/cn'

/** One choice in a row of filters. */
export function FilterChip({ active, onClick, children, tone }: { active: boolean; onClick: () => void; children: ReactNode; tone?: 'dark' }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'rounded-full border px-3 py-1.5 text-caption font-semibold transition-colors',
        active
          ? tone === 'dark'
            ? 'border-slate-800 bg-slate-800 text-white'
            : 'border-primary bg-primary text-primary-foreground'
          : 'border-border bg-surface text-text-secondary hover:bg-surface-muted',
      )}
    >
      {children}
    </button>
  )
}
