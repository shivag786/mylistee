import { useSearchParams } from 'react-router-dom'
import { CategoriesPanel } from '@/features/owner/components/CategoriesPanel'
import { MenuHeader } from '@/features/owner/components/MenuHeader'
import { ProductOffersPanel } from '@/features/owner/components/ProductOffersPanel'
import { ProductsPanel } from '@/features/owner/components/ProductsPanel'
import { usePageTitle } from '@/hooks/usePageTitle'

const PANELS = { items: ProductsPanel, categories: CategoriesPanel, offers: ProductOffersPanel }

/**
 * The shop's menu: its items, their categories, and the offers run on them
 * (today's, past ones, any date, with Repeat). The tab is in the URL
 * (`?tab=offers`) so it survives a reload and can be linked to.
 */
export function ProductsPage() {
  usePageTitle('Menu')
  const asked = useSearchParams()[0].get('tab')
  const tab = asked === 'offers' || asked === 'categories' ? asked : 'items'
  const Panel = PANELS[tab]

  return (
    <div className="space-y-5">
      <MenuHeader tab={tab} />
      <Panel />
    </div>
  )
}
