import { useState } from 'react'
import { Play, Search } from 'lucide-react'
import { ConfirmationDialog } from '@/components/feedback/ConfirmationDialog'
import { ErrorState } from '@/components/feedback/ErrorState'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { MESSAGES } from '@/constants/messages'
import { AdminTable, type Column } from '@/features/admin/components/AdminTable'
import { useLootAdmin, useLootLanguage, useLootSwitch, type LootShop, type LootSwitch } from '@/features/admin/loot'
import { LootDialog } from '@/features/loot/components/LootDialog'
import type { LootLanguage } from '@/features/loot/types'
import { usePageTitle } from '@/hooks/usePageTitle'
import { ApiError } from '@/types/api'
import { toast } from '@/utils/toast'

const LANGUAGES: { value: LootLanguage; label: string }[] = [
  { value: 'hi', label: 'Hindi' },
  { value: 'en', label: 'English' },
]
const failed = (err: unknown) => toast.error(err instanceof ApiError ? err.reason : MESSAGES.errors.generic)

/** Listee Loot: turn it on or off for each shop or for all, and choose the language it opens in. */
export function AdminLootPage() {
  usePageTitle('Listee Loot')
  const { data, isLoading, isError, refetch } = useLootAdmin()
  const change = useLootSwitch()
  const language = useLootLanguage()
  const [search, setSearch] = useState('')
  const [asking, setAsking] = useState<boolean | null>(null)
  const [trying, setTrying] = useState(false)

  const shops = data?.shops ?? []
  const on = shops.filter((s) => s.on).length
  const words = search.trim().toLowerCase()
  const shown = shops.filter((s) => `${s.name} ${s.city ?? ''}`.toLowerCase().includes(words))

  function save(input: LootSwitch, done: string) {
    change.mutate(input, {
      onSuccess: () => toast.success(done),
      onError: failed,
      onSettled: () => setAsking(null),
    })
  }

  const columns: Column<LootShop>[] = [
    {
      key: 'shop',
      label: 'Shop',
      cell: (s) => (
        <>
          <p className="font-semibold text-foreground">{s.name}</p>
          {s.city && <p className="text-small text-text-secondary">{s.city}</p>}
        </>
      ),
    },
    {
      key: 'switch',
      label: '',
      className: 'w-36',
      cell: (s) => (
        <label className="flex min-h-11 cursor-pointer items-center gap-2.5 font-semibold text-foreground">
          <Switch
            checked={s.on}
            disabled={change.isPending}
            onCheckedChange={(next) => save({ on: next, shops: [s.id] }, `${next ? 'On' : 'Off'} at ${s.name}`)}
            aria-label={`Listee Loot at ${s.name}`}
          />
          {s.on ? 'On' : 'Off'}
        </label>
      ),
    },
    { key: 'plays', label: 'Played', cell: (s) => <span className="tabular-nums">{s.plays.toLocaleString('en-IN')}</span> },
    {
      key: 'status',
      label: 'Shop page',
      cell: (s) => (s.active ? <Badge tone="success">Open</Badge> : <Badge tone="neutral">Not active</Badge>),
    },
  ]

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-title font-bold text-foreground">Listee Loot</h1>
          <p className="text-caption text-text-secondary">
            {data ? `On in ${on} of ${shops.length} shops` : 'The catching game on shop pages'}
          </p>
        </div>
        <Button variant="outline" size="md" onClick={() => setTrying(true)} disabled={!data}>
          <Play className="size-4" aria-hidden /> Try the game
        </Button>
      </header>

      {isError && !data ? (
        <ErrorState onRetry={() => void refetch()} />
      ) : (
        <>
          <Card padding="md" className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex-1 basis-60">
              <h2 className="text-body font-bold text-foreground">Language of the words</h2>
              <p className="text-caption text-text-secondary">The game opens in it. Customers can switch. Voices are always Hindi.</p>
            </div>
            <Select
              value={data?.language ?? 'hi'}
              disabled={!data || language.isPending}
              onValueChange={(v) =>
                language.mutate(v as LootLanguage, {
                  onSuccess: (page) => toast.success(`The game opens in ${LANGUAGES.find((l) => l.value === page.language)?.label}`),
                  onError: failed,
                })
              }
            >
              <SelectTrigger className="w-36 shrink-0 bg-surface font-semibold data-[size=default]:h-11" aria-label="Language of the words">
                <SelectValue />
              </SelectTrigger>
              <SelectContent position="popper" align="end">
                {LANGUAGES.map((l) => (
                  <SelectItem key={l.value} value={l.value} className="min-h-11">
                    {l.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Card>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-0 flex-1 basis-60">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-muted" aria-hidden />
              <Input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Shop name or city"
                aria-label="Search shop"
                className="pl-9"
              />
            </div>
            <Button size="md" onClick={() => setAsking(true)} disabled={!data || on === shops.length}>
              Turn on all
            </Button>
            <Button size="md" variant="outline" onClick={() => setAsking(false)} disabled={on === 0}>
              Turn off all
            </Button>
          </div>

          <AdminTable columns={columns} rows={shown} getRowKey={(s) => s.id} isLoading={isLoading} emptyMessage="No shop with this name." />
        </>
      )}

      <ConfirmationDialog
        open={asking !== null}
        onOpenChange={(o) => !o && setAsking(null)}
        title={asking ? `Turn on in all ${shops.length} shops?` : `Turn off in all ${on} shops?`}
        description={asking ? 'Customers see the game on every shop page at once.' : 'The game goes away from every shop page at once.'}
        confirmLabel={asking ? 'Turn on all' : 'Turn off all'}
        isLoading={change.isPending}
        onConfirm={() => save({ on: asking === true, all: true }, asking ? 'On in all shops' : 'Off in all shops')}
      />
      <LootDialog open={trying} onClose={() => setTrying(false)} slug={null} language={data?.language ?? 'hi'} />
    </div>
  )
}
