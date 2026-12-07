/**
 * TanStack Query hooks for raw stock. Every change refreshes the list, the
 * dish recipes and the report, since each one moves the others.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  rawStockService,
  type EntryInput,
  type MaterialInput,
  type PurchaseInput,
  type RecipeInput,
  type ReportPeriod,
} from './rawStockService'

const root = ['owner', 'raw-stock'] as const
const listKey = [...root, 'list'] as const
const recipesKey = [...root, 'recipes'] as const

function useRefresh() {
  const qc = useQueryClient()
  return () => void qc.invalidateQueries({ queryKey: root })
}

export function useRawMaterials() {
  return useQuery({ queryKey: listKey, queryFn: () => rawStockService.list() })
}

export function useRawMovements(id: string | null) {
  return useQuery({
    queryKey: [...root, 'movements', id],
    queryFn: () => rawStockService.movements(id as string),
    enabled: id !== null,
  })
}

export function useRawRecipes() {
  return useQuery({ queryKey: recipesKey, queryFn: () => rawStockService.recipes() })
}

export function useDishRecipe(productId: string | null) {
  return useQuery({
    queryKey: [...root, 'recipe', productId],
    queryFn: () => rawStockService.recipe(productId as string),
    enabled: productId !== null,
  })
}

export function useRawReport(period: ReportPeriod) {
  return useQuery({ queryKey: [...root, 'report', period], queryFn: () => rawStockService.report(period) })
}

export function useSaveMaterial() {
  const refresh = useRefresh()
  return useMutation({
    mutationFn: ({ id, input }: { id: string | null; input: MaterialInput }) =>
      id ? rawStockService.update(id, input) : rawStockService.create(input),
    onSuccess: refresh,
  })
}

export function useRemoveMaterial() {
  const refresh = useRefresh()
  return useMutation({ mutationFn: (id: string) => rawStockService.remove(id), onSuccess: refresh })
}

export function useAddEntry() {
  const refresh = useRefresh()
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: EntryInput }) => rawStockService.addEntry(id, input),
    onSuccess: refresh,
  })
}

export function useUndoEntry() {
  const refresh = useRefresh()
  return useMutation({ mutationFn: (movementId: string) => rawStockService.undo(movementId), onSuccess: refresh })
}

export function useAddPurchase() {
  const refresh = useRefresh()
  return useMutation({ mutationFn: (input: PurchaseInput) => rawStockService.purchase(input), onSuccess: refresh })
}

export function useSaveRecipe() {
  const refresh = useRefresh()
  return useMutation({
    mutationFn: ({ productId, input }: { productId: string; input: RecipeInput }) =>
      rawStockService.saveRecipe(productId, input),
    onSuccess: refresh,
  })
}
