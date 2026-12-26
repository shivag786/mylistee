import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { growKeys } from './useGrow'
import { redemptionService, type OfferFilters } from '../services/redemptionService'
import { ownerKeys } from './useOwner'

export const redemptionKeys = {
  history: ['owner', 'redemptions'] as const,
  offers: ['owner', 'customer-offers'] as const,
}

export function useRedemptionHistory() {
  return useQuery({
    queryKey: redemptionKeys.history,
    queryFn: () => redemptionService.history(),
  })
}

export function useVerifyReward() {
  return useMutation({ mutationFn: (code: string) => redemptionService.verify(code) })
}

export function useRedeemReward() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (code: string) => redemptionService.redeem(code),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: redemptionKeys.history })
      void qc.invalidateQueries({ queryKey: redemptionKeys.offers })
      void qc.invalidateQueries({ queryKey: ownerKeys.dashboard })
    },
  })
}

/** A new win or a PIN used at the counter shows up by itself. */
const OFFERS_EVERY_MS = 30_000

/** Customers' offers at this shop, taken or not. */
export function useCustomerOffers(filters: OfferFilters) {
  return useQuery({
    queryKey: [...redemptionKeys.offers, filters],
    queryFn: () => redemptionService.offers(filters),
    placeholderData: keepPreviousData,
    refetchInterval: OFFERS_EVERY_MS,
  })
}

/** Whose offer a code is. */
export function useFindOffer() {
  return useMutation({ mutationFn: (code: string) => redemptionService.find(code) })
}

/** The customer has taken the offer. */
export function useTakeOffer() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => redemptionService.take(id),
    // Also after a refusal: someone else may have ticked it off already.
    onSettled: () =>
      Promise.all(
        [redemptionKeys.offers, redemptionKeys.history, ownerKeys.dashboard, growKeys.games].map((queryKey) =>
          qc.invalidateQueries({ queryKey }),
        ),
      ),
  })
}
