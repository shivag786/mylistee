/**
 * Live customer-facing business + spin API (document/phase/11). Replaces the
 * mock businessService for the QR-scanned profile; nearby/home listings stay on
 * mock data until their public endpoints land in Milestone 9.
 */
import { apiClient } from '@/services/apiClient'
import { shopPreview, withPreview } from '@/features/store/shopPreview'
import type { PublicBusinessResponse, SpinDraw, SpinResult } from '../publicTypes'

export const publicBusinessService = {
  /** Public profile. Sends the token when present so the spin state is accurate. */
  async getProfile(slug: string): Promise<PublicBusinessResponse> {
    // The owner's preview is not a customer's visit.
    const query = shopPreview ? { preview: 1 } : undefined
    return withPreview(await apiClient.get<PublicBusinessResponse>(`businesses/${slug}`, { query }))
  },

  /** Turn the wheel, signed in or not — the backend decides. `token` goes on with "1 more spin". */
  async draw(businessSlug: string, token: string | null): Promise<SpinDraw> {
    return apiClient.post<SpinDraw>('spinner/draw', { businessSlug, token })
  },

  /** Open the box the wheel stopped on. Needs a signed-in customer. */
  async openBox(businessSlug: string, token: string): Promise<SpinResult> {
    return apiClient.post<SpinResult>('spinner/open', { businessSlug, token })
  },
}
