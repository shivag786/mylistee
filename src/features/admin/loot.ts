/** Listee Loot in the admin panel: the shops that show it, and its language. */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { LootLanguage } from '@/features/loot/types'
import { apiClient } from '@/services/apiClient'

export interface LootShop {
  id: string
  name: string
  city: string | null
  /** Customers can open its page. */
  active: boolean
  on: boolean
  plays: number
}
export interface LootAdmin {
  language: LootLanguage
  shops: LootShop[]
}
/** These shops, or every one. */
export type LootSwitch = { on: boolean } & ({ shops: string[] } | { all: true })

const KEY = ['admin', 'loot'] as const

export const useLootAdmin = () => useQuery({ queryKey: KEY, queryFn: () => apiClient.get<LootAdmin>('admin/loot') })

/** The server answers each change with the whole page. */
function useLootChange<T>(send: (input: T) => Promise<LootAdmin>) {
  const client = useQueryClient()
  return useMutation({ mutationFn: send, onSuccess: (page) => client.setQueryData(KEY, page) })
}
export const useLootSwitch = () => useLootChange((input: LootSwitch) => apiClient.put<LootAdmin>('admin/loot/shops', input))
export const useLootLanguage = () =>
  useLootChange((language: LootLanguage) => apiClient.put<LootAdmin>('admin/loot/language', { language }))
