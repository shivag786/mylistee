import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { publicBusinessService } from '../services/publicBusinessService'
import type { PublicBusinessResponse, SpinDraw, SpinResult } from '../publicTypes'

export const publicBusinessKeys = {
  profile: (slug: string) => ['public-business', slug] as const,
}

export function usePublicBusiness(slug: string) {
  return useQuery<PublicBusinessResponse>({
    queryKey: publicBusinessKeys.profile(slug),
    queryFn: () => publicBusinessService.getProfile(slug),
    enabled: Boolean(slug),
    // Signing in empties the cache. The same shop stays on screen meanwhile, so
    // what the customer was doing here (opening a box, adding a favourite) goes on.
    placeholderData: (shown, query) => (query?.queryKey[1] === slug ? shown : undefined),
  })
}

/** The shop as already loaded by its page; never asks the server itself. */
export function useLoadedBusiness(slug: string) {
  return useQuery<PublicBusinessResponse>({
    queryKey: publicBusinessKeys.profile(slug),
    queryFn: () => publicBusinessService.getProfile(slug),
    enabled: false,
  }).data
}

/** Turn the wheel. */
export function useSpinDraw(slug: string) {
  return useMutation<SpinDraw, Error, string | null>({
    mutationFn: (token) => publicBusinessService.draw(slug, token),
  })
}

/** Open the locked box. Then the profile (spin state) and wallet are refreshed. */
export function useOpenBox(slug: string) {
  const qc = useQueryClient()
  return useMutation<SpinResult, Error, string>({
    mutationFn: (token) => publicBusinessService.openBox(slug, token),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: publicBusinessKeys.profile(slug) })
      void qc.invalidateQueries({ queryKey: ['wallet'] })
    },
  })
}
