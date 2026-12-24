/**
 * Opening the app sends staff to their own panel instead of the customer home.
 *
 * The PWA's start_url is `/`, and so is the bare domain, so a business owner
 * who closes the tab and reopens it comes back to the customer home page — the
 * app apparently having forgotten them, even though the session is intact.
 * Their dashboard is where they meant to land, and it is where signing in would
 * have put them, via the same `landingPathForRole` the login flows use.
 *
 * Only on app *entry*, not on every visit to `/`. React Router labels the
 * location it was created with `default` and gives every later one a generated
 * key, which distinguishes "this tab just opened here" from "the user navigated
 * here" — so an owner can still open Listee as a customer mid-session (to look
 * at how their own listing appears, say) without being thrown back to the
 * dashboard.
 *
 * Customers are left alone: `/` is already their landing page. So is anyone
 * signed out — browsing without an account is the point of the home page, and
 * the login screen is a tap away from it. Sending them to /login instead was
 * tried and reverted.
 */
import { Navigate, useLocation } from 'react-router-dom'
import { Spinner } from '@/components/feedback/Spinner'
import type { UserRole } from '@/types/common'
import { useAuth } from '../hooks/useAuth'
import { landingPathForRole } from '../roleRoutes'

/** Roles whose home is somewhere other than `/`. */
const STAFF_ROLES: UserRole[] = ['business_owner', 'staff', 'admin']

export function AppEntryRedirect({ children }: { children: React.ReactNode }) {
  const { user, status } = useAuth()
  const location = useLocation()

  const isAppEntry = location.key === 'default'

  // Nothing to decide unless this is the entry — a mid-session visit to `/`
  // renders the home page without waiting on anything.
  if (!isAppEntry) return <>{children}</>

  // A stored token is still being verified, so we do not yet know whether this
  // is an owner. Rendering the customer home now would show it for a beat and
  // then yank it away.
  if (status === 'initializing') {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background">
        <Spinner size={32} label="Checking your session" />
      </div>
    )
  }

  if (user && STAFF_ROLES.includes(user.role)) {
    return <Navigate to={landingPathForRole(user.role)} replace />
  }

  return <>{children}</>
}
