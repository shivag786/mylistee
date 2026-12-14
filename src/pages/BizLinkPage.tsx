import { Navigate, useParams } from 'react-router-dom'
import { ROUTES } from '@/constants/routes'

/**
 * The "View order" button on the shop's WhatsApp alert. In the Listee Business
 * app the same link opens the order there; in a browser it lands here and goes
 * on to the order in the shop panel (sign-in first if needed, then back).
 */
export function BizLinkPage() {
  const { ref = '' } = useParams<{ ref: string }>()
  const [, kind, id] = /^(cake|order)-(.+)$/.exec(ref) ?? []
  if (kind === 'cake' && id) return <Navigate to={`${ROUTES.owner.cakes}?order=${encodeURIComponent(id)}`} replace />

  return <Navigate to={ROUTES.owner.orders} replace />
}

export default BizLinkPage
