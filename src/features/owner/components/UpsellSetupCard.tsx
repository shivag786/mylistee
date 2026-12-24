/**
 * Order settings · Suggestions. The shop sets this up once: which kinds of
 * suggestion are on, what to offer while people wait, and what goes well
 * with each dish. Every customer then sees them in the cart and on the order.
 */
import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus, Sparkles, X } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Spinner } from '@/components/feedback/Spinner'
import { useProducts } from '@/features/owner/hooks/useProducts'
import {
  UPSELL_KINDS,
  upsellService,
  type UpsellKind,
  type UpsellSetup,
} from '@/features/owner/services/serviceSettingsService'
import { WithPreview } from './CustomerPreview'
import { UpsellPreview } from './UpsellPreview'
import { toast } from '@/utils/toast'
import { ApiError } from '@/types/api'
import { MESSAGES } from '@/constants/messages'

const KEY = ['owner', 'upsell'] as const
const MAX_WAIT = 8
const MAX_PAIRS = 4

const KIND_TEXT: Record<UpsellKind, { title: string; body: string }> = {
  addons: {
    title: 'Extras on a dish',
    body: '“Add cheese to Veg Momos · +₹10”. Uses the add-ons on your dishes.',
  },
  upgrade: { title: 'Bigger size', body: '“₹20 more: Full plate”. Uses the sizes on your dishes.' },
  wait: {
    title: 'While you wait',
    body: 'Shown on the order while it is made. One tap adds it to the same order.',
  },
  pairs: {
    title: 'Goes well with',
    body: 'The dishes you pick below, shown when a customer adds that dish.',
  },
  target: {
    title: 'Reach the bill discount',
    body: 'One dish that takes the bill to your bill discount.',
  },
  together: { title: 'People also take', body: 'Learned from your own orders. Nothing to set up.' },
}

const select =
  'h-9 w-full rounded-lg border border-border bg-surface px-2 text-caption text-foreground'

export function UpsellSetupCard({ step }: { step: number }) {
  const qc = useQueryClient()
  const setup = useQuery({ queryKey: KEY, queryFn: upsellService.get })
  const products = useProducts()
  const save = useMutation({
    mutationFn: (input: Partial<UpsellSetup>) => upsellService.save(input),
    onSuccess: (data) => qc.setQueryData(KEY, data),
  })
  const [draft, setDraft] = useState<UpsellSetup | null>(null)

  useEffect(() => {
    if (setup.data) setDraft(setup.data)
  }, [setup.data])

  const dishes = useMemo(
    () => (products.data ?? []).filter((p) => p.inStock !== false),
    [products.data],
  )
  const name = useMemo(
    () => new Map((products.data ?? []).map((p) => [p.id, p.name])),
    [products.data],
  )

  if (setup.isLoading || products.isLoading || !draft) {
    return (
      <Card padding="lg" className="flex justify-center">
        <Spinner size={24} label="Loading suggestions" />
      </Card>
    )
  }

  const current = draft
  const set = (patch: Partial<UpsellSetup>) => setDraft({ ...draft, ...patch })
  const setPairs = (productId: string, pairsWith: string[]) =>
    set({ pairs: draft.pairs.map((r) => (r.productId === productId ? { ...r, pairsWith } : r)) })
  const unpaired = dishes.filter((d) => !draft.pairs.some((r) => r.productId === d.id))

  function submit() {
    save.mutate(
      { ...current, pairs: current.pairs.filter((r) => r.pairsWith.length > 0) },
      {
        onSuccess: () => toast.success('Suggestions saved. Customers see them from now on.'),
        onError: (err) =>
          toast.error(err instanceof ApiError ? err.message : MESSAGES.errors.generic),
      },
    )
  }

  return (
    <Card className="space-y-5" padding="lg">
      <div>
        <h2 className="flex items-center gap-2 text-body-lg font-semibold text-foreground">
          <Sparkles className="size-5 text-amber-500" aria-hidden /> {step}. Suggestions to
          customers
        </h2>
        <p className="text-caption text-text-secondary">
          Set this up once. Customers see it in the cart and on their order, so each bill grows a
          little.
        </p>
      </div>

      <WithPreview preview={<UpsellPreview setup={draft} dishes={dishes} />}>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
          {UPSELL_KINDS.map((k) => (
            <label
              key={k}
              className="flex items-start justify-between gap-3 rounded-xl border border-border p-3"
            >
              <span>
                <span className="block text-body font-medium text-foreground">
                  {KIND_TEXT[k].title}
                </span>
                <span className="block text-caption text-text-secondary">{KIND_TEXT[k].body}</span>
              </span>
              <Switch
                checked={draft.switches[k]}
                onCheckedChange={(on) => set({ switches: { ...draft.switches, [k]: on } })}
                aria-label={KIND_TEXT[k].title}
              />
            </label>
          ))}
        </div>

        {draft.switches.wait && (
          <section className="space-y-2">
            <h3 className="text-body font-semibold text-foreground">
              While you wait · up to {MAX_WAIT} dishes
            </h3>
            <p className="text-caption text-text-secondary">
              Quick things: a drink, a dip, a sweet.
            </p>
            <Chips
              ids={draft.waitItems}
              name={name}
              onRemove={(id) => set({ waitItems: draft.waitItems.filter((x) => x !== id) })}
            />
            {draft.waitItems.length < MAX_WAIT && (
              <select
                className={select}
                value=""
                aria-label="Add a while-you-wait dish"
                onChange={(e) =>
                  e.target.value && set({ waitItems: [...draft.waitItems, e.target.value] })
                }
              >
                <option value="">+ Add a dish…</option>
                {dishes
                  .filter((d) => !draft.waitItems.includes(d.id))
                  .map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
              </select>
            )}
          </section>
        )}

        {draft.switches.pairs && (
          <section className="space-y-3">
            <h3 className="text-body font-semibold text-foreground">
              Goes well with · up to {MAX_PAIRS} per dish
            </h3>
            <p className="text-caption text-text-secondary">
              Example: Veg Momos → Cold drink, Extra chutney.
            </p>
            {draft.pairs.map((row) => (
              <div key={row.productId} className="space-y-2 rounded-xl bg-surface-muted p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-body font-semibold text-foreground">
                    {name.get(row.productId) ?? 'Dish'}
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      set({ pairs: draft.pairs.filter((r) => r.productId !== row.productId) })
                    }
                    className="text-caption text-text-muted hover:text-destructive"
                  >
                    Remove
                  </button>
                </div>
                <Chips
                  ids={row.pairsWith}
                  name={name}
                  onRemove={(id) =>
                    setPairs(
                      row.productId,
                      row.pairsWith.filter((x) => x !== id),
                    )
                  }
                />
                {row.pairsWith.length < MAX_PAIRS && (
                  <select
                    className={select}
                    value=""
                    aria-label={`Add what goes well with ${name.get(row.productId) ?? 'this dish'}`}
                    onChange={(e) =>
                      e.target.value && setPairs(row.productId, [...row.pairsWith, e.target.value])
                    }
                  >
                    <option value="">+ Goes well with…</option>
                    {dishes
                      .filter((d) => d.id !== row.productId && !row.pairsWith.includes(d.id))
                      .map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                  </select>
                )}
              </div>
            ))}
            {unpaired.length > 0 && (
              <label className="flex items-center gap-2">
                <Plus className="size-4 shrink-0 text-primary" aria-hidden />
                <select
                  className={select}
                  value=""
                  aria-label="Pick a dish to set what goes with it"
                  onChange={(e) =>
                    e.target.value &&
                    set({ pairs: [...draft.pairs, { productId: e.target.value, pairsWith: [] }] })
                  }
                >
                  <option value="">Pick a dish…</option>
                  {unpaired.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </section>
        )}

        <div className="flex justify-end">
          <Button onClick={submit} isLoading={save.isPending}>
            Save suggestions
          </Button>
        </div>
      </WithPreview>
    </Card>
  )
}

function Chips({
  ids,
  name,
  onRemove,
}: {
  ids: string[]
  name: Map<string, string>
  onRemove: (id: string) => void
}) {
  if (ids.length === 0) return null
  return (
    <div className="flex flex-wrap gap-1.5">
      {ids.map((id) => (
        <span
          key={id}
          className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-caption font-medium text-amber-900 dark:bg-amber-900/40 dark:text-amber-100"
        >
          {name.get(id) ?? 'Dish'}
          <button
            type="button"
            onClick={() => onRemove(id)}
            aria-label={`Remove ${name.get(id) ?? 'dish'}`}
          >
            <X className="size-3.5" aria-hidden />
          </button>
        </span>
      ))}
    </div>
  )
}
