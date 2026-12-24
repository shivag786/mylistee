/**
 * Global auth state. On boot it (1) resolves any pending Google redirect
 * sign-in, then (2) restores the session from a stored token. Exposes Google
 * sign-in / sign-out and a dev-only login. Server state (profile details,
 * wallet) lives in TanStack Query, not here.
 */
import { createContext, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { getAuthToken, setAuthToken, setUnauthorizedHandler } from '@/services/apiClient'
import { storage } from '@/utils/storage'
import { toast } from '@/utils/toast'
import { ApiError } from '@/types/api'
import type { UserRole } from '@/types/common'
import { authService } from '../services/authService'
import { clearPostLoginTarget } from '../postLoginTarget'
import type { AuthSession, AuthStatus, AuthUser, OtpTicket } from '../types'

/**
 * The last profile auth/me returned, so a refresh while the server is briefly
 * down still opens the app (as the vendor app does) instead of signing out.
 * Same device and lifetime as the token itself; cleared with it.
 */
const CACHED_USER_KEY = 'listee.auth.user'

function readCachedUser(): AuthUser | null {
  const raw = storage.get(CACHED_USER_KEY)
  if (!raw) return null
  try {
    const user = JSON.parse(raw) as AuthUser
    return user && typeof user.id === 'string' && typeof user.role === 'string' ? user : null
  } catch {
    return null
  }
}

function writeCachedUser(user: AuthUser | null): void {
  if (user) storage.set(CACHED_USER_KEY, JSON.stringify(user))
  else storage.remove(CACHED_USER_KEY)
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

interface AuthContextValue {
  user: AuthUser | null
  status: AuthStatus
  /** The server isn't answering right now; the session is kept and retried. */
  reconnecting: boolean
  isAuthenticated: boolean
  signInWithGoogle: () => Promise<AuthUser>
  pinLogin: (identifier: string, pin: string, country?: string) => Promise<AuthUser>
  staffLogin: (mobile: string, pin: string, code: string) => Promise<AuthUser>
  /** A signed-in user, or a ticket to choose a PIN with. */
  otpVerify: (country: string, mobile: string, code: string) => Promise<AuthUser | OtpTicket>
  otpComplete: (ticket: string, name: string | null, pin: string) => Promise<AuthUser>
  /** The signed-in user changed on the server (e.g. a new sign-in mobile). */
  updateUser: (user: AuthUser) => void
  registerOwner: (name: string, mobile: string, pin: string) => Promise<AuthUser>
  registerCustomer: (name: string, mobile: string, pin: string) => Promise<AuthUser>
  becomeOwner: () => Promise<AuthUser>
  devLogin: (email: string, name?: string, role?: UserRole) => Promise<AuthUser>
  signOut: () => Promise<void>
}

// eslint-disable-next-line react-refresh/only-export-components
export const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [user, setUser] = useState<AuthUser | null>(null)
  const [status, setStatus] = useState<AuthStatus>('initializing')
  /** Restoring the session is waiting on a server that isn't answering. */
  const [reconnecting, setReconnecting] = useState(false)

  useEffect(() => {
    let active = true

    async function bootstrap() {
      // 1) Returning from a Google redirect? Complete it first.
      try {
        const redirected = await authService.completeRedirectSignIn()
        if (redirected) {
          if (!active) return
          writeCachedUser(redirected.user)
          setUser(redirected.user)
          setStatus('authenticated')
          return
        }
      } catch (err) {
        // Only reached when the user really did come back from Google — either
        // the browser blocked the result or the backend refused the token. Say
        // so; silently falling through is what left people tapping a button
        // that looked like it did nothing.
        if (active && !getAuthToken()) {
          toast.error(
            err instanceof ApiError ? err.message : 'Sign-in could not be completed. Please try again.',
          )
        }
        // fall through to token restore
      }

      // 2) Restore an existing session from the stored token.
      if (!getAuthToken()) {
        if (active) setStatus('unauthenticated')
        return
      }
      // Only the server saying "this token is no good" (401/403) ends the
      // session. A 500/503 or no answer at all means the server is having a
      // moment — the live database restarts now and then — and signing people
      // out for that is what kept logging them out on refresh. Instead, open
      // the app with the last known profile and keep asking until it answers.
      const cached = readCachedUser()
      for (let attempt = 0; active; attempt++) {
        try {
          const me = await authService.fetchMe()
          if (!active) return
          writeCachedUser(me)
          setUser(me)
          setReconnecting(false)
          setStatus('authenticated')
          return
        } catch (err) {
          if (!active) return
          if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
            setAuthToken(null)
            writeCachedUser(null)
            setReconnecting(false)
            setStatus('unauthenticated')
            return
          }
          setReconnecting(true)
          if (cached && attempt === 0) {
            setUser(cached)
            setStatus('authenticated')
          }
          await wait(Math.min(1000 * 2 ** attempt, 15_000))
        }
      }
    }

    void bootstrap()
    return () => {
      active = false
    }
  }, [])

  // React to a 401 on any authenticated request (expired/revoked token).
  useEffect(() => {
    setUnauthorizedHandler(() => {
      writeCachedUser(null)
      setUser(null)
      setStatus('unauthenticated')
      queryClient.clear()
    })
    return () => setUnauthorizedHandler(null)
  }, [queryClient])

  const applySession = useCallback(
    (session: AuthSession) => {
      // Drop any cached server state from a previous session/user so the new
      // user always fetches fresh data (fixes e.g. a stale "no business" result
      // sending a real owner to registration).
      queryClient.clear()
      writeCachedUser(session.user)
      setUser(session.user)
      setStatus('authenticated')
      return session.user
    },
    [queryClient],
  )

  const signInWithGoogle = useCallback(
    async () => applySession(await authService.signInWithGoogle()),
    [applySession],
  )

  const pinLogin = useCallback(
    async (identifier: string, pin: string, country?: string) =>
      applySession(await authService.pinLogin(identifier, pin, country)),
    [applySession],
  )

  const staffLogin = useCallback(
    async (mobile: string, pin: string, code: string) =>
      applySession(await authService.staffLogin(mobile, pin, code)),
    [applySession],
  )

  const otpVerify = useCallback(
    async (country: string, mobile: string, code: string) => {
      const result = await authService.otpVerify(country, mobile, code)
      return 'token' in result ? applySession(result) : result
    },
    [applySession],
  )

  const otpComplete = useCallback(
    async (ticket: string, name: string | null, pin: string) =>
      applySession(await authService.otpComplete(ticket, name, pin)),
    [applySession],
  )

  const updateUser = useCallback((next: AuthUser) => {
    writeCachedUser(next)
    setUser(next)
  }, [])

  const registerOwner = useCallback(
    async (name: string, mobile: string, pin: string) =>
      applySession(await authService.registerOwner(name, mobile, pin)),
    [applySession],
  )

  const registerCustomer = useCallback(
    async (name: string, mobile: string, pin: string) =>
      applySession(await authService.registerCustomer(name, mobile, pin)),
    [applySession],
  )

  const becomeOwner = useCallback(async () => {
    const updated = await authService.becomeOwner()
    // Role changed — drop cached customer-scoped queries so owner data is fresh.
    queryClient.clear()
    writeCachedUser(updated)
    setUser(updated)
    return updated
  }, [queryClient])

  const devLogin = useCallback(
    async (email: string, name?: string, role?: UserRole) =>
      applySession(await authService.devLogin(email, name, role)),
    [applySession],
  )

  const signOut = useCallback(async () => {
    await authService.signOut()
    // Otherwise the next person to sign in on this device inherits wherever the
    // last one was headed.
    clearPostLoginTarget()
    writeCachedUser(null)
    setUser(null)
    setStatus('unauthenticated')
    queryClient.clear()
  }, [queryClient])

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      status,
      reconnecting,
      isAuthenticated: status === 'authenticated',
      signInWithGoogle,
      pinLogin,
      staffLogin,
      otpVerify,
      otpComplete,
      updateUser,
      registerOwner,
      registerCustomer,
      becomeOwner,
      devLogin,
      signOut,
    }),
    [user, status, reconnecting, signInWithGoogle, pinLogin, staffLogin, otpVerify, otpComplete, updateUser, registerOwner, registerCustomer, becomeOwner, devLogin, signOut],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
