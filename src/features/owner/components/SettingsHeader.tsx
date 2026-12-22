import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeft } from 'lucide-react'
import { ROUTES } from '@/constants/routes'

/**
 * The top of a settings page: "‹ Settings" back to the settings home, then the
 * page's title and one line on what it holds. Every settings box opens a page
 * with this header, so the way back is always in the same place.
 */
export function SettingsHeader({ title, hint, icon }: { title: string; hint?: string; icon?: ReactNode }) {
  return (
    <header className="space-y-2">
      <Link
        to={ROUTES.owner.settings}
        className="-ml-1 inline-flex h-9 items-center gap-0.5 rounded-lg pr-2 text-caption font-bold text-text-secondary transition-colors hover:text-primary"
      >
        <ChevronLeft className="size-5" aria-hidden /> Settings
      </Link>
      <div className="flex items-center gap-3">
        {icon && (
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-primary-soft text-primary">{icon}</span>
        )}
        <div className="min-w-0">
          <h1 className="text-title font-bold text-foreground">{title}</h1>
          {hint && <p className="text-caption text-text-secondary">{hint}</p>}
        </div>
      </div>
    </header>
  )
}
