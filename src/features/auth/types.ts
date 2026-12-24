import type { UserRole } from '@/types/common'

export type UserStatus = 'active' | 'suspended' | 'pending'

export interface AuthUser {
  id: string
  name: string
  email: string
  photoUrl: string | null
  phone: string | null
  role: UserRole
  status: UserStatus
  /** Whether mobile + PIN sign-in works for this account. Google-only ⇒ false. */
  hasPin?: boolean
  /** Shop staff only: what the owner lets them do (see owner/staffAccess). */
  staff?: {
    id: string
    role: string
    permissions: string[]
    maxDiscountPercent: number | null
    phone: string | null
  } | null
}

export interface AuthSession {
  token: string
  user: AuthUser
}

export type AuthStatus = 'initializing' | 'authenticated' | 'unauthenticated'

/** After a right code: the number has no PIN yet (or no account), so the customer chooses one. */
export interface OtpTicket {
  needsPin: true
  ticket: string
  isNew: boolean
  name: string | null
}
