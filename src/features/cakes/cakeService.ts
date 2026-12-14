import { apiClient } from '@/services/apiClient'
import type {
  CakeDesign,
  CakeForWhom,
  CakeFulfilment,
  CakeOccasion,
  CakeOrder,
  CakeOrderList,
  CakePage,
  CakeSettings,
  RazorpaySession,
} from './cakeTypes'

export interface CakeOrderInput {
  /** quick: just photos and/or a note — the shop sends the price */
  mode?: 'design' | 'quick'
  people?: number | null
  designId?: string | null
  occasion?: CakeOccasion | null
  forWhom?: CakeForWhom | null
  age?: number | null
  flavour?: string
  weight?: number
  eggless: boolean
  style?: string | null
  shape?: string | null
  extras: { name: string; qty: number }[]
  message?: string
  note?: string
  fulfilment: CakeFulfilment
  address?: string
  date: string
  slot: string
  name: string
  phone: string
  photos: File[]
  printPhoto?: File | null
}

export interface CakeEditInput {
  flavour?: string
  weight?: number
  eggless?: boolean
  message?: string
  note?: string
  fulfilment?: 'pickup' | 'delivery' | 'midnight'
  address?: string
  date?: string
  slot?: string
  photos?: File[]
}

export interface CakeDesignInput {
  name?: string
  photo?: File | null
  occasions?: string[]
  forWhom?: string[]
  extra?: number
  minWeight?: number
  style?: string | null
  shape?: string | null
  active?: boolean
}

function orderForm(i: CakeOrderInput): FormData {
  const f = new FormData()
  const put = (k: string, v: string | number | null | undefined) => {
    if (v !== null && v !== undefined && v !== '') f.append(k, String(v))
  }
  put('mode', i.mode)
  put('people', i.people)
  put('designId', i.designId)
  put('occasion', i.occasion)
  put('forWhom', i.forWhom)
  put('age', i.age)
  put('flavour', i.flavour)
  put('weight', i.weight)
  f.append('eggless', i.eggless ? '1' : '0')
  put('style', i.style)
  put('shape', i.shape)
  i.extras.forEach((e, n) => {
    f.append(`extras[${n}][name]`, e.name)
    f.append(`extras[${n}][qty]`, String(e.qty))
  })
  put('message', i.message?.trim())
  put('note', i.note?.trim())
  put('fulfilment', i.fulfilment)
  put('address', i.address?.trim())
  put('date', i.date)
  put('slot', i.slot)
  put('name', i.name.trim())
  put('phone', i.phone.trim())
  i.photos.forEach((p) => f.append('photos[]', p))
  if (i.printPhoto) f.append('printPhoto', i.printPhoto)
  return f
}

function designForm(i: CakeDesignInput): FormData {
  const f = new FormData()
  if (i.name !== undefined) f.append('name', i.name)
  if (i.photo) f.append('photo', i.photo)
  // An empty value clears the list on the server (FormData can't carry an empty array).
  if (i.occasions)
    i.occasions.length
      ? i.occasions.forEach((o) => f.append('occasions[]', o))
      : f.append('occasions', '')
  if (i.forWhom)
    i.forWhom.length ? i.forWhom.forEach((o) => f.append('forWhom[]', o)) : f.append('forWhom', '')
  if (i.extra !== undefined) f.append('extra', String(i.extra))
  if (i.minWeight !== undefined) f.append('minWeight', String(i.minWeight))
  if (i.style !== undefined) f.append('style', i.style ?? '')
  if (i.shape !== undefined) f.append('shape', i.shape ?? '')
  if (i.active !== undefined) f.append('active', i.active ? '1' : '0')
  return f
}

export const cakeService = {
  // Customer
  page: (slug: string) => apiClient.get<CakePage>(`businesses/${slug}/cakes`, { auth: false }),
  create: (slug: string, input: CakeOrderInput) =>
    apiClient.post<CakeOrder>(`businesses/${slug}/cake-orders`, orderForm(input)),
  mine: () => apiClient.get<CakeOrder[]>('cake-orders'),
  one: (id: string) => apiClient.get<CakeOrder>(`cake-orders/${id}`),
  pay: (id: string, part: 'advance' | 'balance' = 'advance') =>
    apiClient.post<{ checkout: RazorpaySession }>(`cake-orders/${id}/pay`, { part }),
  verify: (
    id: string,
    body: { razorpayOrderId: string; razorpayPaymentId: string; razorpaySignature: string },
  ) => apiClient.post<CakeOrder>(`cake-orders/${id}/verify`, body),
  confirm: (id: string) => apiClient.post<CakeOrder>(`cake-orders/${id}/confirm`),
  cancel: (id: string) => apiClient.post<CakeOrder>(`cake-orders/${id}/cancel`),
  /** Change the order before the advance is paid: it goes back to the shop. */
  edit: (id: string, input: CakeEditInput) => {
    const f = new FormData()
    Object.entries(input).forEach(([k, v]) => {
      if (k === 'photos' || v === undefined || v === null) return
      f.append(k, typeof v === 'boolean' ? (v ? '1' : '0') : String(v))
    })
    input.photos?.forEach((p) => f.append('photos[]', p))
    return apiClient.post<CakeOrder>(`cake-orders/${id}/edit`, f)
  },
  react: (id: string, reaction: 'approved' | 'change', note?: string) =>
    apiClient.post<CakeOrder>(`cake-orders/${id}/react`, { reaction, note }),

  // Shop
  settings: () => apiClient.get<CakeSettings>('business/cakes/settings'),
  saveSettings: (input: Partial<CakeSettings>) =>
    apiClient.put<CakeSettings>('business/cakes/settings', input),
  designs: () => apiClient.get<CakeDesign[]>('business/cakes/designs'),
  addDesign: (input: CakeDesignInput) =>
    apiClient.post<CakeDesign>('business/cakes/designs', designForm(input)),
  saveDesign: (id: string, input: CakeDesignInput) =>
    apiClient.post<CakeDesign>(`business/cakes/designs/${id}`, designForm(input)),
  deleteDesign: (id: string) => apiClient.delete<null>(`business/cakes/designs/${id}`),
  orders: (tab: string) => apiClient.get<CakeOrderList>('business/cake-orders', { query: { tab } }),
  order: (id: string) => apiClient.get<CakeOrder>(`business/cake-orders/${id}`),
  act: (
    id: string,
    action: string,
    extra: {
      price?: number
      reason?: string
      method?: string
      flavour?: string
      weight?: number
    } = {},
  ) => apiClient.patch<CakeOrder>(`business/cake-orders/${id}`, { action, ...extra }),
  photo: (id: string, photo: File) => {
    const f = new FormData()
    f.append('photo', photo)
    return apiClient.post<CakeOrder>(`business/cake-orders/${id}/photo`, f)
  },
}
