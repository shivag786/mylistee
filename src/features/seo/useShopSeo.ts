import { useEffect } from 'react'
import type { ShopSeo } from '@/features/businesses/publicTypes'
import { setHeadTag, setMetaTag } from './headTags'

const JSON_LD = 'script[data-seo="shop-jsonld"]'

/** A shop's own title, description, photo and structured data. The website's server writes the same ones (scripts/site.php). */
export function useShopSeo(seo: ShopSeo | undefined) {
  useEffect(() => {
    if (!seo) return
    document.title = seo.title
    setMetaTag('name', 'description', seo.description)
    setMetaTag('property', 'og:title', seo.title)
    setMetaTag('property', 'og:description', seo.description)
    setMetaTag('name', 'twitter:title', seo.title)
    setMetaTag('name', 'twitter:description', seo.description)
    if (seo.image) {
      setMetaTag('property', 'og:image', seo.image)
      setMetaTag('name', 'twitter:image', seo.image)
    }
    setHeadTag(
      JSON_LD,
      () => {
        const s = document.createElement('script')
        s.type = 'application/ld+json'
        s.dataset.seo = 'shop-jsonld'
        return s
      },
      (el) => {
        el.textContent = JSON.stringify(seo.jsonLd)
      },
    )
  }, [seo])

  // Another page is not this shop.
  useEffect(() => () => document.head.querySelector(JSON_LD)?.remove(), [])
}
