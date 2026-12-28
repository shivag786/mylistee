import { useLayoutEffect } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'

/**
 * A page opened from a link starts at its top; the browser alone would keep the
 * scroll of the page before it. Back and forward are left to the browser, which
 * returns to where the visitor was. Changes within a page (a filter, the cart)
 * keep its address path, so they do not move it.
 */
export function ScrollToTop() {
  const { pathname } = useLocation()
  const type = useNavigationType()

  useLayoutEffect(() => {
    if (type !== 'POP') window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
    // Only a new page moves the scroll, not a new way of reaching the same one.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname])

  return null
}
