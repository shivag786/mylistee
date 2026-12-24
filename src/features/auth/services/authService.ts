/**
 * Auth service — the only place that orchestrates Firebase + the auth API.
 * Flow: Google (popup or redirect) → Firebase ID token → exchange with Laravel
 * for a Sanctum token (document/phase/12 §Firebase Login Flow). All Firebase
 * calls go through `firebaseAuth`; all HTTP goes through `apiClient`.
 */
import { apiClient, setAuthToken } from '@/services/apiClient'
import { isProduction } from '@/config/env'
import { ApiError } from '@/types/api'
import { storage } from '@/utils/storage'
import type { UserRole } from '@/types/common'
import {
  consumeRedirectResult,
  hasPendingRedirect,
  signInWithGoogle as firebaseGoogleSignIn,
  signOutFromFirebase,
} from './firebaseAuth'
import type { AuthSession, AuthUser, OtpTicket } from '../types'

/** Set where staff sign in, so the next sign-in on that computer opens their page. */
export const STAFF_DEVICE_KEY = 'listee.staffDevice'

async function exchangeIdToken(idToken: string): Promise<AuthSession> {
  const session = await apiClient.post<AuthSession>('auth/google', { idToken }, { auth: false })
  setAuthToken(session.token)
  return session
}

export const authService = {
  /**
   * Full Google sign-in. Resolves with the session (popup path) or throws
   * REDIRECT_IN_PROGRESS when the browser is navigating away to Google.
   */
  async signInWithGoogle(): Promise<AuthSession> {
    const idToken = await firebaseGoogleSignIn()
    return exchangeIdToken(idToken)
  },

  /**
   * Resolve a pending redirect sign-in on boot. Returns the session when the
   * user just returned from Google, or null when nothing is pending.
   *
   * Throws when we know the user came back from Google and still got nothing:
   * that is the browser blocking the cross-domain auth iframe, and swallowing
   * it silently is what made sign-in look like a dead button on those devices.
   */
  async completeRedirectSignIn(): Promise<AuthSession | null> {
    const wasRedirecting = hasPendingRedirect()
    const idToken = await consumeRedirectResult()
    if (!idToken) {
      if (wasRedirecting) {
        throw new ApiError(
          'Google could not complete sign-in in this browser. Please try again, or open Listee in Chrome or Safari.',
          401,
        )
      }
      return null
    }
    return exchangeIdToken(idToken)
  },

  /**
   * Customer sign-up with mobile + PIN, offered when an admin has turned mobile
   * login on. Signs the new customer in. The server refuses it while that is off.
   */
  async registerCustomer(name: string, mobile: string, pin: string): Promise<AuthSession> {
    const session = await apiClient.post<AuthSession>(
      'auth/register-customer',
      { name, mobile, pin },
      { auth: false },
    )
    setAuthToken(session.token)
    return session
  },

  /** Public business-owner sign-up (mobile + PIN). Signs the new owner in. */
  async registerOwner(name: string, mobile: string, pin: string): Promise<AuthSession> {
    const session = await apiClient.post<AuthSession>(
      'auth/register-owner',
      { name, mobile, pin },
      { auth: false },
    )
    setAuthToken(session.token)
    return session
  },

  /** Mobile (with its country) or email + PIN sign-in, for everyone. */
  async pinLogin(identifier: string, pin: string, country?: string): Promise<AuthSession> {
    const session = await apiClient.post<AuthSession>(
      'auth/pin-login',
      { identifier, pin, ...(country ? { country } : {}) },
      { auth: false },
    )
    setAuthToken(session.token)
    storage.remove(STAFF_DEVICE_KEY)
    return session
  },

  /** A shop's staff on the web: their mobile and PIN, and the owner's code of the day. */
  async staffLogin(mobile: string, pin: string, code: string): Promise<AuthSession> {
    const session = await apiClient.post<AuthSession>('auth/staff-web-login', { mobile, pin, code }, { auth: false })
    setAuthToken(session.token)
    storage.set(STAFF_DEVICE_KEY, '1')
    return session
  },

  /** Send a one-time sign-in code to the number on WhatsApp. */
  otpSend(country: string, mobile: string): Promise<{ resendIn: number; expiresIn: number }> {
    return apiClient.post('auth/otp/send', { country, mobile }, { auth: false })
  },

  /**
   * Check the code. A customer with a PIN is signed straight in; a new number
   * (or one without a PIN yet) gets a ticket to choose a PIN with.
   */
  async otpVerify(country: string, mobile: string, code: string): Promise<AuthSession | OtpTicket> {
    const result = await apiClient.post<AuthSession | OtpTicket>(
      'auth/otp/verify',
      { country, mobile, code },
      { auth: false },
    )
    if ('token' in result) setAuthToken(result.token)
    return result
  },

  /** Make the account (name for new numbers) with the PIN they chose, and sign in. */
  async otpComplete(ticket: string, name: string | null, pin: string): Promise<AuthSession> {
    const session = await apiClient.post<AuthSession>(
      'auth/otp/complete',
      { ticket, name, pin },
      { auth: false },
    )
    setAuthToken(session.token)
    return session
  },

  /** Local-only shortcut (disabled in production) for verifying the app. */
  async devLogin(email: string, name?: string, role?: UserRole): Promise<AuthSession> {
    if (isProduction) throw new Error('Dev login is disabled in production.')
    const session = await apiClient.post<AuthSession>(
      'auth/dev-login',
      { email, name, role },
      { auth: false },
    )
    setAuthToken(session.token)
    return session
  },

  /**
   * Upgrade the signed-in customer into a business owner ("list your business").
   * Same session — the server returns the updated user, no new token.
   */
  async becomeOwner(): Promise<AuthUser> {
    return apiClient.post<AuthUser>('auth/become-owner')
  },

  /**
   * Change the signed-in user's PIN. The server verifies the current PIN and
   * leaves tokens intact, so the session survives — no re-login needed.
   */
  async changePin(currentPin: string, newPin: string): Promise<void> {
    await apiClient.post('auth/change-pin', { currentPin, newPin })
  },

  async fetchMe(): Promise<AuthUser> {
    return apiClient.get<AuthUser>('auth/me')
  },

  async signOut(): Promise<void> {
    try {
      await apiClient.post('auth/logout')
    } finally {
      setAuthToken(null)
      await signOutFromFirebase()
    }
  },
}
