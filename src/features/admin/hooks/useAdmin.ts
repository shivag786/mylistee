/**
 * TanStack Query hooks for the Super Admin panel (Milestone 14). Server state
 * lives here; mutations invalidate the affected lists so the UI stays in sync.
 */
import { useMutation, useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query'
import { adminService } from '../services/adminService'
import type {
  BroadcastInput,
  BusinessUpdateInput,
  CategoryInput,
  ImportApplyInput,
  ListFilters,
  PlatformSettings,
} from '../types'

export const adminKeys = {
  dashboard: ['admin', 'dashboard'] as const,
  fraud: ['admin', 'fraud'] as const,
  businesses: (f: ListFilters) => ['admin', 'businesses', f] as const,
  customers: (f: ListFilters) => ['admin', 'customers', f] as const,
  offers: (f: ListFilters) => ['admin', 'offers', f] as const,
  reviews: (f: ListFilters) => ['admin', 'reviews', f] as const,
  plans: ['admin', 'plans'] as const,
  featureFlags: ['admin', 'feature-flags'] as const,
  settings: ['admin', 'settings'] as const,
  cms: ['admin', 'cms'] as const,
  auditLogs: (f: ListFilters) => ['admin', 'audit-logs', f] as const,
  categories: ['admin', 'categories'] as const,
  categoryRequests: (status?: string) => ['admin', 'category-requests', status ?? 'all'] as const,
}

function invalidate(qc: ReturnType<typeof useQueryClient>, key: string) {
  void qc.invalidateQueries({ queryKey: ['admin', key] })
  void qc.invalidateQueries({ queryKey: adminKeys.dashboard })
}

export const useAdminDashboard = () =>
  useQuery({ queryKey: adminKeys.dashboard, queryFn: () => adminService.dashboard() })

export const useAdminFraud = () =>
  useQuery({ queryKey: adminKeys.fraud, queryFn: () => adminService.fraud() })

// ---- Businesses ----
export const useAdminBusinesses = (filters: ListFilters) =>
  useQuery({
    queryKey: adminKeys.businesses(filters),
    queryFn: () => adminService.businesses(filters),
    placeholderData: keepPreviousData,
  })

export function useBusinessActions() {
  const qc = useQueryClient()
  const done = () => invalidate(qc, 'businesses')
  return {
    setStatus: useMutation({
      mutationFn: (v: { id: string; status: string }) =>
        adminService.setBusinessStatus(v.id, v.status),
      onSuccess: done,
    }),
    verify: useMutation({
      mutationFn: (id: string) => adminService.verifyBusiness(id),
      onSuccess: done,
    }),
    feature: useMutation({
      mutationFn: (id: string) => adminService.featureBusiness(id),
      onSuccess: done,
    }),
    resetOwnerPin: useMutation({ mutationFn: (id: string) => adminService.resetOwnerPin(id) }),
    welcome: useMutation({ mutationFn: (id: string) => adminService.sendWelcome(id) }),
    update: useMutation({
      mutationFn: (v: { id: string; input: BusinessUpdateInput }) =>
        adminService.updateBusiness(v.id, v.input),
      onSuccess: done,
    }),
    uploadImage: useMutation({
      mutationFn: (v: { id: string; type: 'logo' | 'cover'; image: File }) =>
        adminService.uploadBusinessImage(v.id, v.type, v.image),
      onSuccess: done,
    }),
  }
}

// ---- Business Import Engine (SPEC-011) ----
export const useImportPreview = () =>
  useMutation({ mutationFn: (url: string) => adminService.importPreview(url) })

export function useImportApply() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (input: ImportApplyInput) => adminService.importApply(input),
    onSuccess: () => {
      invalidate(qc, 'businesses')
      void qc.invalidateQueries({ queryKey: ['admin', 'import-logs'] })
    },
  })
}

export const useImportLogs = (filters: ListFilters) =>
  useQuery({
    queryKey: ['admin', 'import-logs', filters] as const,
    queryFn: () => adminService.importLogs(filters),
    placeholderData: keepPreviousData,
  })

// ---- Customers ----
export const useAdminCustomers = (filters: ListFilters) =>
  useQuery({
    queryKey: adminKeys.customers(filters),
    queryFn: () => adminService.customers(filters),
    placeholderData: keepPreviousData,
  })

/** Reset a locked-out customer's PIN; the new one comes back once, in the result. */
export function useResetCustomerPin() {
  return useMutation({
    mutationFn: (id: string) => adminService.resetCustomerPin(id),
  })
}

export function useSetCustomerDemo() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { id: string; demo: boolean }) => adminService.setCustomerDemo(v.id, v.demo),
    onSuccess: () => invalidate(qc, 'customers'),
  })
}

export function useSetCustomerStatus() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { id: string; status: string }) =>
      adminService.setCustomerStatus(v.id, v.status),
    onSuccess: () => invalidate(qc, 'customers'),
  })
}

// ---- Offers ----
export const useAdminOffers = (filters: ListFilters) =>
  useQuery({
    queryKey: adminKeys.offers(filters),
    queryFn: () => adminService.offers(filters),
    placeholderData: keepPreviousData,
  })

export function useSetOfferStatus() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { id: string; status: string }) => adminService.setOfferStatus(v.id, v.status),
    onSuccess: () => invalidate(qc, 'offers'),
  })
}

// ---- Reviews ----
export const useAdminReviews = (filters: ListFilters) =>
  useQuery({
    queryKey: adminKeys.reviews(filters),
    queryFn: () => adminService.reviews(filters),
    placeholderData: keepPreviousData,
  })

export function useSetReviewStatus() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { id: string; status: string }) => adminService.setReviewStatus(v.id, v.status),
    onSuccess: () => invalidate(qc, 'reviews'),
  })
}

// ---- Revenue ----
export const useAdminRevenue = (filters: import('../types').RevenueFilters) =>
  useQuery({
    queryKey: ['admin', 'revenue', filters] as const,
    queryFn: () => adminService.revenue(filters),
    placeholderData: keepPreviousData,
  })

// ---- Gateway payments & refunds ----
/** Every customer order across shops, with its payment trail. */
export const useAdminOrders = (filters: import('../types').OrderFilters) =>
  useQuery({
    queryKey: ['admin', 'orders', filters] as const,
    queryFn: () => adminService.orders(filters),
    placeholderData: keepPreviousData,
  })

export const useAdminPayments = (filters: import('../types').PaymentFilters) =>
  useQuery({
    queryKey: ['admin', 'payments', filters] as const,
    queryFn: () => adminService.payments(filters),
    placeholderData: keepPreviousData,
  })

/**
 * Issue a refund. Invalidates revenue too — a refund changes the totals on that
 * page, and an admin who refunds then checks revenue should see the new number.
 */
export function useRefundPayment() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { id: string; amount?: number; reason?: string }) =>
      adminService.refundPayment(v.id, { amount: v.amount, reason: v.reason }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'payments'] })
      void qc.invalidateQueries({ queryKey: ['admin', 'revenue'] })
    },
  })
}

// ---- Plans ----
export const useAdminPlans = () =>
  useQuery({ queryKey: adminKeys.plans, queryFn: () => adminService.plans() })

export function useUpdatePlan() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { key: string; payload: Record<string, unknown> }) =>
      adminService.updatePlan(v.key, v.payload),
    onSuccess: () => void qc.invalidateQueries({ queryKey: adminKeys.plans }),
  })
}

export function useCreatePlan() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload: Record<string, unknown>) => adminService.createPlan(payload),
    onSuccess: () => void qc.invalidateQueries({ queryKey: adminKeys.plans }),
  })
}

// ---- Broadcast ----
export function useBroadcast() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: adminService.broadcast,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'broadcasts'] })
      // Delivery runs after the response — refresh again once it has had time.
      setTimeout(() => void qc.invalidateQueries({ queryKey: ['admin', 'broadcasts'] }), 4000)
    },
  })
}

export const useBroadcasts = () =>
  useQuery({ queryKey: ['admin', 'broadcasts'] as const, queryFn: () => adminService.broadcasts() })

export const useBroadcastPreview = (payload: Omit<BroadcastInput, 'title'>, enabled = true) =>
  useQuery({
    queryKey: ['admin', 'broadcast-preview', payload] as const,
    queryFn: () => adminService.broadcastPreview(payload),
    enabled,
    placeholderData: keepPreviousData,
  })

export const useAdminBusiness = (id: string | undefined) =>
  useQuery({
    queryKey: ['admin', 'business', id] as const,
    queryFn: () => adminService.business(id as string),
    enabled: !!id,
  })

// ---- Homepage banners ----
export const useAdminBanners = () =>
  useQuery({ queryKey: ['admin', 'banners'] as const, queryFn: () => adminService.banners() })

export function useBannerActions() {
  const qc = useQueryClient()
  const done = () => {
    void qc.invalidateQueries({ queryKey: ['admin', 'banners'] })
    void qc.invalidateQueries({ queryKey: ['banners'] }) // refresh the public homepage feed
  }
  return {
    create: useMutation({
      mutationFn: (input: import('../types').BannerInput) => adminService.createBanner(input),
      onSuccess: done,
    }),
    update: useMutation({
      mutationFn: (v: { id: string; input: import('../types').BannerInput }) =>
        adminService.updateBanner(v.id, v.input),
      onSuccess: done,
    }),
    remove: useMutation({
      mutationFn: (id: string) => adminService.deleteBanner(id),
      onSuccess: done,
    }),
    toggle: useMutation({
      mutationFn: (id: string) => adminService.toggleBanner(id),
      onSuccess: done,
    }),
    reorder: useMutation({
      mutationFn: (order: string[]) => adminService.reorderBanners(order),
      onSuccess: done,
    }),
  }
}

// ---- Feature flags ----
export const useFeatureFlags = () =>
  useQuery({ queryKey: adminKeys.featureFlags, queryFn: () => adminService.featureFlags() })

export function useSetFeatureFlag() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { key: string; enabled: boolean }) =>
      adminService.setFeatureFlag(v.key, v.enabled),
    onSuccess: () => void qc.invalidateQueries({ queryKey: adminKeys.featureFlags }),
  })
}

// ---- Settings ----
export const useAdminSettings = () =>
  useQuery({ queryKey: adminKeys.settings, queryFn: () => adminService.settings() })

export function useUpdateSettings() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload: Partial<PlatformSettings>) => adminService.updateSettings(payload),
    onSuccess: (data) => {
      qc.setQueryData(adminKeys.settings, data)
      // Public config carries the theme and other admin switches — refresh it so
      // a change shows straight away on this device too.
      void qc.invalidateQueries({ queryKey: ['app', 'config'] })
      void qc.invalidateQueries({ queryKey: ['system', 'config'] })
    },
  })
}

export function useUploadOrderSound() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (file: File) => adminService.uploadOrderSound(file),
    onSuccess: (data) => qc.setQueryData(adminKeys.settings, data),
  })
}

export function useRemoveOrderSound() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => adminService.removeOrderSound(),
    onSuccess: (data) => qc.setQueryData(adminKeys.settings, data),
  })
}

/** Customer app tones ("order placed", "order accepted"): upload / remove. */
export function useCustomerSound() {
  const qc = useQueryClient()
  const onSuccess = (data: PlatformSettings) => qc.setQueryData(adminKeys.settings, data)
  return {
    upload: useMutation({
      mutationFn: ({ kind, file }: { kind: 'placed' | 'accepted'; file: File }) =>
        adminService.uploadCustomerSound(kind, file),
      onSuccess,
    }),
    remove: useMutation({
      mutationFn: (kind: 'placed' | 'accepted') => adminService.removeCustomerSound(kind),
      onSuccess,
    }),
  }
}

/** Upload / remove the app icon; both change what /config serves. */
export function useAppIconActions() {
  const qc = useQueryClient()
  const onSuccess = (data: PlatformSettings) => {
    qc.setQueryData(adminKeys.settings, data)
    void qc.invalidateQueries({ queryKey: ['app', 'config'] })
    void qc.invalidateQueries({ queryKey: ['system', 'config'] })
  }
  return {
    upload: useMutation({
      mutationFn: (file: File) => adminService.uploadAppIcon(file),
      onSuccess,
    }),
    remove: useMutation({ mutationFn: () => adminService.removeAppIcon(), onSuccess }),
  }
}

// ---- CMS ----
export const useCmsPages = () =>
  useQuery({ queryKey: adminKeys.cms, queryFn: () => adminService.cmsPages() })

export function useUpdateCms() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { slug: string; payload: { title: string; body?: string; status?: string } }) =>
      adminService.updateCms(v.slug, v.payload),
    onSuccess: () => void qc.invalidateQueries({ queryKey: adminKeys.cms }),
  })
}

export function useDeleteCms() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (slug: string) => adminService.deleteCms(slug),
    onSuccess: () => void qc.invalidateQueries({ queryKey: adminKeys.cms }),
  })
}

// ---- Audit logs ----
export const useAuditLogs = (filters: ListFilters) =>
  useQuery({
    queryKey: adminKeys.auditLogs(filters),
    queryFn: () => adminService.auditLogs(filters),
    placeholderData: keepPreviousData,
  })

// ---- Master categories (Phase 7.1) ----
export const useAdminCategories = () =>
  useQuery({ queryKey: adminKeys.categories, queryFn: () => adminService.categories() })

export function useCategoryActions() {
  const qc = useQueryClient()
  const done = () => invalidate(qc, 'categories')
  return {
    create: useMutation({
      mutationFn: (input: CategoryInput) => adminService.createCategory(input),
      onSuccess: done,
    }),
    update: useMutation({
      mutationFn: (v: { id: string; input: CategoryInput }) =>
        adminService.updateCategory(v.id, v.input),
      onSuccess: done,
    }),
    remove: useMutation({
      mutationFn: (id: string) => adminService.deleteCategory(id),
      onSuccess: done,
    }),
    reorder: useMutation({
      mutationFn: (order: string[]) => adminService.reorderCategories(order),
      onSuccess: done,
    }),
    setVisibility: useMutation({
      mutationFn: (v: {
        id: string
        payload: {
          showOnHomepage?: boolean
          showInSearch?: boolean
          customCakes?: boolean
          whatsappOrders?: boolean
        }
      }) => adminService.setCategoryVisibility(v.id, v.payload),
      onSuccess: done,
    }),
  }
}

export const useCategoryRequests = (status?: string) =>
  useQuery({
    queryKey: adminKeys.categoryRequests(status),
    queryFn: () => adminService.categoryRequests(status),
    placeholderData: keepPreviousData,
  })

export function useCategoryRequestActions() {
  const qc = useQueryClient()
  const done = () => {
    void qc.invalidateQueries({ queryKey: ['admin', 'category-requests'] })
    void qc.invalidateQueries({ queryKey: adminKeys.categories })
    void qc.invalidateQueries({ queryKey: adminKeys.dashboard })
  }
  return {
    approve: useMutation({
      mutationFn: (id: string) => adminService.approveCategoryRequest(id),
      onSuccess: done,
    }),
    reject: useMutation({
      mutationFn: (v: { id: string; note?: string }) =>
        adminService.rejectCategoryRequest(v.id, v.note),
      onSuccess: done,
    }),
  }
}
