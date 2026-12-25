import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { rewardService } from './rewardService'
import type { CouponFormValues, OwnerRewards, ScratchCard } from './types'
import type { PlaceOrderPayload } from '@/features/orders/customerOrderService'

export const rewardKeys = {
  owner: ['owner', 'rewards'] as const,
  repeatCustomers: ['owner', 'rewards', 'customers'] as const,
  cards: ['customer', 'reward-cards'] as const,
  loyalty: (shop?: string) => ['customer', 'loyalty-cards', shop ?? null] as const,
  quote: (payload: unknown) => ['cart', 'quote', payload] as const,
}

export function useOwnerRewards() {
  return useQuery({ queryKey: rewardKeys.owner, queryFn: rewardService.get })
}

export function useRepeatCustomers(enabled = true) {
  return useQuery({ queryKey: rewardKeys.repeatCustomers, queryFn: rewardService.repeatCustomers, enabled })
}

/** The signed-in customer's scratch cards. */
export function useScratchCards(enabled = true) {
  return useQuery({ queryKey: rewardKeys.cards, queryFn: rewardService.cards, enabled })
}

/** The signed-in customer's loyalty cards, the shop they are in first. */
export function useLoyaltyCards(shop?: string) {
  return useQuery({ queryKey: rewardKeys.loyalty(shop), queryFn: () => rewardService.loyalty(shop) })
}

/** Scratch one open; the list updates in place so the card stays where it is. */
export function useRevealCard() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => rewardService.reveal(id),
    onSuccess: (card) =>
      qc.setQueryData<ScratchCard[]>(rewardKeys.cards, (list) => list?.map((c) => (c.id === card.id ? card : c))),
  })
}

export function useRewardActions() {
  const qc = useQueryClient()
  const refresh = () => void qc.invalidateQueries({ queryKey: rewardKeys.owner })

  return {
    saveRules: useMutation({
      mutationFn: (rules: Pick<OwnerRewards, 'billDiscount' | 'comeback' | 'loyalty'>) => rewardService.saveRules(rules),
      onSuccess: (data) => qc.setQueryData(rewardKeys.owner, data),
    }),
    createCoupon: useMutation({ mutationFn: (v: CouponFormValues) => rewardService.createCoupon(v), onSuccess: refresh }),
    updateCoupon: useMutation({
      mutationFn: (v: { id: string; values: CouponFormValues }) => rewardService.updateCoupon(v.id, v.values),
      onSuccess: refresh,
    }),
    deleteCoupon: useMutation({ mutationFn: (id: string) => rewardService.deleteCoupon(id), onSuccess: refresh }),
  }
}

/**
 * The server's bill for the cart, refetched as items, coupon or service mode
 * change. Keeps the last bill on screen while the next one loads.
 */
export function useCartQuote(
  payload: (Pick<PlaceOrderPayload, 'business' | 'items' | 'serviceType'> & { couponCode?: string; coinsToUse?: number }) | null,
) {
  return useQuery({
    queryKey: rewardKeys.quote(payload),
    queryFn: () => rewardService.quote(payload!),
    enabled: payload !== null && payload.items.length > 0,
    placeholderData: keepPreviousData,
    staleTime: 15_000,
  })
}
