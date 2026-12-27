import { CombosPanel } from '@/features/owner/components/CombosPanel'
import { MenuHeader } from '@/features/owner/components/MenuHeader'
import { PlanUsageBanner } from '@/features/owner/components/PlanUsageBanner'
import { usePageTitle } from '@/hooks/usePageTitle'

/** Combos (Phase 7.3): the Combos tab of the menu. Bundle 2–3 items at a special price. */
export function CombosPage() {
  usePageTitle('Combos')

  return (
    <div className="space-y-5">
      <MenuHeader tab="combos" />
      <PlanUsageBanner metric="activeCombos" />
      <CombosPanel />
    </div>
  )
}
