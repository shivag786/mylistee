import type { ReactNode } from 'react'
import { Armchair, MessageCircle, Navigation, Phone } from 'lucide-react'
import { ExpandableText } from '@/components/data/ExpandableText'
import { ROUTES } from '@/constants/routes'
import type { PublicBusiness } from '../publicTypes'

/** Google Maps for the shop's pin, or its written address. */
function mapsUrl(business: PublicBusiness): string | null {
  const place =
    business.latitude != null && business.longitude != null ? `${business.latitude},${business.longitude}` : business.address
  return place ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}` : null
}

/** What the shop says about itself, and the buttons to reach it. */
export function ShopContact({ business }: { business: PublicBusiness }) {
  const maps = mapsUrl(business)
  return (
    <>
      {business.description && <ExpandableText text={business.description} limit={110} />}

      <div className="flex flex-wrap gap-2">
        {maps && <Action icon={<Navigation />} label="Directions" href={maps} />}
        {business.phone && <Action icon={<Phone />} label="Call" href={`tel:${business.phone}`} />}
        {business.whatsapp && <Action icon={<MessageCircle />} label="WhatsApp" href={`https://wa.me/${business.whatsapp.replace(/\D/g, '')}`} />}
        {business.tableBooking && <Action icon={<Armchair />} label="Book a table" href={`${ROUTES.businessProfile(business.slug)}/book`} />}
      </div>
    </>
  )
}

function Action({ icon, label, href }: { icon: ReactNode; label: string; href: string }) {
  const outside = href.startsWith('http')
  return (
    <a
      href={href}
      target={outside ? '_blank' : undefined}
      rel={outside ? 'noreferrer' : undefined}
      className="inline-flex h-11 items-center gap-1.5 rounded-button border border-border bg-surface px-3.5 text-caption font-semibold text-foreground transition-colors hover:bg-surface-muted [&_svg]:size-4"
    >
      {icon}
      {label}
    </a>
  )
}
