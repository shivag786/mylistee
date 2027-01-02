import { lazy, Suspense } from 'react'
import { Dialog } from '@/components/ui/dialog'
import type { LootLanguage } from '../types'

const LootStage = lazy(() => import('./LootStage').then((m) => ({ default: m.LootStage })))

interface LootDialogProps {
  open: boolean
  onClose: () => void
  /** The shop whose play is counted; null = the admin tries it, nothing is counted. */
  slug: string | null
  language: LootLanguage
  /** To the shop's menu, after a play. */
  onMenu?: () => void
}

/** Listee Loot over the whole screen; its code and pictures load when it is opened. */
export function LootDialog({ open, onClose, ...stage }: LootDialogProps) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      {open && (
        <Suspense fallback={null}>
          <LootStage {...stage} onClose={onClose} />
        </Suspense>
      )}
    </Dialog>
  )
}
