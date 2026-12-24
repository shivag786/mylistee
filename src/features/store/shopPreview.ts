/**
 * A look at the shop page as a customer sees it, for the owner's settings
 * (ShopPreviewDialog shows it in a phone frame). The address says which kind of
 * order to show as on or off; nothing is saved, counted as a visit, or tappable.
 * Only works inside that frame — the same address opened by itself is the
 * normal shop page.
 */
import type { PublicBusinessResponse } from '@/features/businesses/publicTypes'
import { ROUTES } from '@/constants/routes'

export type PreviewKind = 'online' | 'table'

const PARAM = 'preview'

export function shopPreviewUrl(slug: string, kind: PreviewKind, on: boolean, tableId?: string): string {
  const q = new URLSearchParams({ [PARAM]: `${kind}-${on ? 'on' : 'off'}` })
  if (kind === 'table' && tableId) q.set('table', tableId)
  return `${ROUTES.businessProfile(slug)}?${q.toString()}`
}

function readPreview(): { kind: PreviewKind; on: boolean } | null {
  if (typeof window === 'undefined' || window.self === window.top) return null
  try {
    // Another website's frame throws here: only our own panel may preview.
    if (window.parent.location.origin !== window.location.origin) return null
  } catch {
    return null
  }
  const m = /^(online|table)-(on|off)$/.exec(new URLSearchParams(window.location.search).get(PARAM) ?? '')
  return m ? { kind: m[1] as PreviewKind, on: m[2] === 'on' } : null
}

/** What this frame previews; null on every normal visit. */
export const shopPreview = readPreview()

/** The shop as it would be with that switch on or off. */
export function withPreview(data: PublicBusinessResponse, preview = shopPreview): PublicBusinessResponse {
  if (!preview) return data
  const b = data.business
  const onlineOff = preview.kind === 'online' ? !preview.on : Boolean(b.ordersPaused)
  const tableOff = preview.kind === 'table' ? !preview.on : Boolean(b.tableOrdersPaused ?? b.ordersPaused)
  const modes = b.service.modes
  return {
    ...data,
    business: {
      ...b,
      ordersPaused: onlineOff,
      tableOrdersPaused: tableOff,
      menuOnly: onlineOff && tableOff,
      service: { ...b.service, modes: preview.kind === 'table' && preview.on && !modes.includes('dine_in') ? [...modes, 'dine_in'] : modes },
    },
  }
}
