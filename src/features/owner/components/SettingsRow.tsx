import type { ReactNode } from 'react'
import { cn } from '@/utils/cn'

/** One setting: icon, what it is, what it does now, and its switch. */
export function SettingsRow({
  icon,
  title,
  hint,
  tone,
  action,
  children,
}: {
  icon: ReactNode
  title: string
  hint: string
  tone?: 'danger' | 'warning'
  /** A small link or button under the hint. */
  action?: ReactNode
  children: ReactNode
}) {
  return (
    <div
      className={cn(
        'flex items-center gap-3 px-4 py-3.5',
        tone === 'danger' && 'bg-destructive-soft/40',
        tone === 'warning' && 'bg-warning-soft/50',
      )}
    >
      <span
        className={cn(
          'grid size-10 shrink-0 place-items-center rounded-xl',
          tone === 'danger'
            ? 'bg-danger text-danger-foreground'
            : tone === 'warning'
              ? 'bg-warning text-warning-foreground'
              : 'bg-primary-soft text-primary',
        )}
      >
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-foreground">{title}</p>
        <p className="text-small text-text-secondary">{hint}</p>
        {action}
      </div>
      {children}
    </div>
  )
}
