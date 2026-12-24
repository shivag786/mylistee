import type { ReactNode } from 'react'
import { motion } from 'framer-motion'
import { Eye } from 'lucide-react'

/** A setting on the left, how it looks on the right (below it on a phone). */
export function WithPreview({ children, preview }: { children: ReactNode; preview: ReactNode }) {
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
      <div className="min-w-0 space-y-4">{children}</div>
      <div className="min-w-0 self-start lg:sticky lg:top-16">{preview}</div>
    </div>
  )
}

/**
 * How a setting will look, live, before it is saved. The screen inside is made
 * of the same parts the real page uses, and cannot be tapped. Rows that slide
 * sideways on the real page wrap here, so nothing is hidden.
 */
export function CustomerPreview({
  title = 'Customer will see',
  note,
  children,
}: {
  title?: string
  /** One line under the screen, e.g. what is only an example. */
  note?: ReactNode
  children: ReactNode
}) {
  return (
    <aside aria-label={title} className="rounded-2xl bg-surface-muted p-3">
      <p className="mb-2 flex items-center gap-1.5 text-small font-bold text-text-secondary">
        <Eye className="size-3.5 text-primary" aria-hidden /> {title}
      </p>
      <motion.div
        inert
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="mx-auto w-full max-w-sm select-none space-y-3 overflow-hidden rounded-3xl border-4 border-foreground/80 bg-background p-3 [&_li]:w-[calc(50%-0.25rem)] [&_ul]:flex-wrap"
      >
        {children}
      </motion.div>
      {note && <p className="mt-2 text-small text-text-secondary">{note}</p>}
    </aside>
  )
}
