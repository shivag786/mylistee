/**
 * Business owner API — all calls go through the shared apiClient (service-layer
 * rule, document/phase/04). Profile create/update send multipart FormData so
 * logo/cover uploads work; updates use POST + `_method=PUT` spoofing because
 * PHP does not parse multipart bodies on native PUT.
 */
import { apiClient } from '@/services/apiClient'
import type { BusinessFormValues, BusinessQr, DashboardData, GalleryImage, OwnerBusiness } from '../types'

export interface OwnerReview {
  id: string
  /** Null when a review-link reviewer skipped the overall star. */
  rating: number | null
  comment: string | null
  reply: string | null
  repliedAt: string | null
  customerName: string | null
  items: { type: 'product' | 'combo'; name: string; rating: number }[]
  /** Reviewer's mobile — review-link reviews only. */
  phone: string | null
  /** 'link' = through the shop's review link; 'app' = signed-in customer after an order. */
  source: 'link' | 'app'
  /** Hidden by the owner from their public page (still counts in the rating). */
  isHidden: boolean
  /** Removed by an admin — the owner can't show it again. */
  isRemovedByAdmin: boolean
  createdAt: string | null
}

export interface OfferSuggestion {
  title: string
  type: string
  rewardValue: string | null
  reason: string
  /** 'template' | 'analytics' | 'ai' */
  source: string
}

export interface OfferSuggestions {
  suggestions: OfferSuggestion[]
  aiEnabled: boolean
}

export interface OwnerCategoryRequest {
  id: string
  name: string
  status: 'pending' | 'approved' | 'rejected'
  reviewNote: string | null
  createdAt: string | null
}

/** Append only defined, non-empty form fields to a FormData payload. */
function appendField(form: FormData, key: string, value: unknown): void {
  if (value === undefined || value === null || value === '') return
  if (value instanceof File) {
    form.append(key, value)
  } else {
    form.append(key, String(value))
  }
}

function toFormData(values: Partial<BusinessFormValues>): FormData {
  const form = new FormData()
  const { logo, cover, ...fields } = values
  for (const [key, value] of Object.entries(fields)) appendField(form, key, value)
  if (logo) form.append('logo', logo)
  if (cover) form.append('cover', cover)
  return form
}

export const ownerService = {
  async getProfile(): Promise<OwnerBusiness> {
    return apiClient.get<OwnerBusiness>('business/profile')
  },

  async register(values: BusinessFormValues): Promise<OwnerBusiness> {
    return apiClient.post<OwnerBusiness>('business', toFormData(values))
  },

  async updateProfile(values: Partial<BusinessFormValues>): Promise<OwnerBusiness> {
    const form = toFormData(values)
    form.append('_method', 'PUT') // method spoofing for multipart
    return apiClient.post<OwnerBusiness>('business/profile', form)
  },

  async getDashboard(): Promise<DashboardData> {
    return apiClient.get<DashboardData>('business/dashboard')
  },

  /** Today's code for staff signing in on the web, when it ends, and how many staff there are. */
  staffDayCode: () => apiClient.get<{ code: string; until: string; staffCount: number }>('business/staff/day-code'),

  async dailyIdeaSeen(): Promise<void> {
    await apiClient.post('business/dashboard/daily-idea/seen')
  },

  async getQr(): Promise<BusinessQr> {
    return apiClient.get<BusinessQr>('business/qr')
  },

  async recordQrDownload(): Promise<BusinessQr> {
    return apiClient.post<BusinessQr>('business/qr/download')
  },

  async addGalleryImage(image: File): Promise<GalleryImage> {
    const form = new FormData()
    form.append('image', image)
    return apiClient.post<GalleryImage>('business/gallery', form)
  },

  async removeGalleryImage(id: string): Promise<void> {
    await apiClient.delete(`business/gallery/${id}`)
  },

  async getReviews(): Promise<OwnerReview[]> {
    return apiClient.get<OwnerReview[]>('business/reviews')
  },

  async getOfferSuggestions(): Promise<OfferSuggestions> {
    return apiClient.get<OfferSuggestions>('business/offers/suggestions')
  },

  async replyToReview(id: string, reply: string): Promise<OwnerReview> {
    return apiClient.post<OwnerReview>(`business/reviews/${id}/reply`, { reply })
  },

  async setReviewHidden(id: string, hidden: boolean): Promise<OwnerReview> {
    return apiClient.patch<OwnerReview>(`business/reviews/${id}/visibility`, { hidden })
  },

  async getCategoryRequests(): Promise<OwnerCategoryRequest[]> {
    return apiClient.get<OwnerCategoryRequest[]>('business/category-requests')
  },

  async requestCategory(name: string, sampleImage?: File | null): Promise<OwnerCategoryRequest> {
    const form = new FormData()
    form.append('name', name)
    if (sampleImage) form.append('sample_image', sampleImage)
    return apiClient.post<OwnerCategoryRequest>('business/category-requests', form)
  },
}
