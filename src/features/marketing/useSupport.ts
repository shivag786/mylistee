import { useAppConfig } from '@/hooks/useAppConfig'
import { SUPPORT_EMAIL } from './site'

/** How to reach the Listee team: the admin's email and WhatsApp number (Settings). */
export function useSupport() {
  const { data } = useAppConfig()
  const digits = (data?.support?.whatsapp || data?.support?.phone || '').replace(/\D/g, '')
  const whatsapp = digits.length === 10 ? `91${digits}` : digits
  const wa = whatsapp.length > 10 ? `https://wa.me/${whatsapp}?text=${encodeURIComponent('Hi Listee, I want to know more for my shop.')}` : null
  return { email: data?.support?.email || SUPPORT_EMAIL, whatsapp, wa }
}
