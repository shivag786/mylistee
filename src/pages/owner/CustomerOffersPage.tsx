import { ClaimByCode } from '@/features/owner/components/ClaimByCode'
import { CustomerOffersList } from '@/features/owner/components/CustomerOffersList'
import { usePageTitle } from '@/hooks/usePageTitle'

/** Every offer customers got from the shop: give one by its code, or from the list. */
export function CustomerOffersPage() {
  usePageTitle('Customer offers')
  return (
    <div className="space-y-5">
      <ClaimByCode />
      <CustomerOffersList heading={<h1 className="text-title font-bold text-foreground">Customer offers</h1>} />
    </div>
  )
}
