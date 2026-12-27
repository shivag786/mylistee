import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronRight, Package, Plus, ScanLine, Tags, type LucideIcon } from 'lucide-react'
import { SegmentedControl } from '@/components/navigation/SegmentedControl'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { ROUTES } from '@/constants/routes'
import { useOwnerMenu } from '@/features/owner/hooks/useOwnerMenu'
import { useProductCategories, useProducts } from '@/features/owner/hooks/useProducts'

export type MenuTab = 'items' | 'categories' | 'combos' | 'offers'

const R = ROUTES.owner
const TAB_PAGE: Record<MenuTab, string> = {
  items: R.products,
  categories: R.menuTab('categories'),
  combos: R.combos,
  offers: R.menuTab('offers'),
}
const TAB_LABEL: Record<MenuTab, string> = { items: 'Items', categories: 'Categories', combos: 'Combos', offers: 'Offers' }

/** What the Add button on a phone can start. */
const ADD: { to: string; icon: LucideIcon; title: string; text: string }[] = [
  { to: `${R.products}?add=1`, icon: Package, title: 'Item', text: 'Name, price and category' },
  { to: `${R.menuTab('categories')}&new=1`, icon: Tags, title: 'Category', text: 'Like Cakes, Momos or Drinks' },
  { to: `${R.products}?scan=1`, icon: ScanLine, title: 'Scan menu with AI', text: 'Take a photo and we fill the items' },
]

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/**
 * The top of the shop's menu: how much is on it, the way to add to it, and the
 * four tabs. Combos keep their own page, so links to them go on working.
 */
export function MenuHeader({ tab }: { tab: MenuTab }) {
  const navigate = useNavigate()
  const [choosing, setChoosing] = useState(false)
  const { data: products } = useProducts()
  const { data: categories } = useProductCategories()
  const { inside } = useOwnerMenu()
  const combos = tab === 'combos' || inside[R.products]?.some((i) => i.to === R.combos)
  const tabs = (Object.keys(TAB_PAGE) as MenuTab[]).filter((t) => t !== 'combos' || combos)
  // Combos and offers have an Add of their own.
  const adds = tab === 'items' || tab === 'categories'

  function start(to: string) {
    setChoosing(false)
    navigate(to, { replace: true })
  }

  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-title font-bold text-foreground">Menu</h1>
          <p className="text-caption text-text-secondary">
            {products && categories ? `${count(products.length, 'item', 'items')} in ${count(categories.length, 'category', 'categories')}` : 'What customers see and order'}
          </p>
        </div>
        {adds && (
          <>
            <Button variant="gold" size="md" className="min-w-26 sm:hidden" leftIcon={<Plus className="size-5" />} onClick={() => setChoosing(true)}>
              Add
            </Button>
            <div className="hidden gap-3 sm:flex">
              <Button variant="outline" size="md" leftIcon={<ScanLine className="size-5" />} onClick={() => start(ADD[2].to)}>
                Scan menu with AI
              </Button>
              <Button variant="gold" size="md" leftIcon={<Plus className="size-5" />} onClick={() => start(ADD[0].to)}>
                Add item
              </Button>
            </div>
          </>
        )}
      </header>

      <SegmentedControl<MenuTab>
        ariaLabel="Menu sections"
        options={tabs.map((value) => ({ value, label: TAB_LABEL[value] }))}
        value={tab}
        onChange={(next) => navigate(TAB_PAGE[next], { replace: true })}
        className="flex w-full rounded-button sm:inline-flex sm:w-auto [&>button]:min-h-11 [&>button]:flex-1 [&>button]:rounded-button [&>button]:px-1 sm:[&>button]:px-6 [&>button>span:first-child]:rounded-button"
      />

      <Sheet open={choosing} onOpenChange={setChoosing}>
        <SheetContent side="bottom" className="gap-0 rounded-t-card pb-[calc(1rem+env(safe-area-inset-bottom))]">
          <SheetHeader className="px-5 pb-2 pt-5">
            <SheetTitle>Add to your menu</SheetTitle>
            <SheetDescription className="sr-only">Choose what to add.</SheetDescription>
          </SheetHeader>
          <ul className="space-y-2.5 px-4 pb-2">
            {ADD.map(({ to, icon: Icon, title, text }) => (
              <li key={to}>
                <button
                  type="button"
                  onClick={() => start(to)}
                  className="flex min-h-18 w-full items-center gap-3.5 rounded-2xl border border-border bg-surface px-4 py-3 text-left outline-none hover:border-primary focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
                    <Icon className="size-5.5" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-foreground">{title}</span>
                    <span className="block text-caption text-text-secondary">{text}</span>
                  </span>
                  <ChevronRight className="size-5 text-text-muted" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        </SheetContent>
      </Sheet>
    </>
  )
}
