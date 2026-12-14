import { useState, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { PasswordInput } from '@/components/forms/PasswordInput'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { landingPathForRole } from '@/features/auth/roleRoutes'
import { MESSAGES } from '@/constants/messages'
import { toast } from '@/utils/toast'
import { ApiError } from '@/types/api'
import { ForgotPinLink } from './ForgotPinDialog'
import { PhoneField } from './PhoneField'
import { DEFAULT_COUNTRY, countryOf, isValidMobile } from '../countries'
import { storage } from '@/utils/storage'

/** Kept apart from the customer login's, so one never mixes with the other's number. */
const LAST_COUNTRY_KEY = 'listee.business.lastCountry'

interface LocationState {
  from?: { pathname: string }
}

interface PinLoginFormProps {
  submitLabel: string
  submitIcon?: ReactNode
  initialMobile?: string
  initialPin?: string
}

/**
 * Mobile + PIN sign-in, shared by the owner and admin login pages. On success
 * it routes to the intended page (if any) or the role's landing screen.
 */
export function PinLoginForm({
  submitLabel,
  submitIcon,
  initialMobile = '',
  initialPin = '',
}: PinLoginFormProps) {
  const { pinLogin } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as LocationState | null)?.from?.pathname

  const [mobile, setMobile] = useState(initialMobile)
  const [country, setCountry] = useState(() => storage.get(LAST_COUNTRY_KEY) ?? DEFAULT_COUNTRY)
  // Older admin accounts may only have an email.
  const [useEmail, setUseEmail] = useState(false)
  const [pin, setPin] = useState(initialPin)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit() {
    const id = mobile.trim()
    const secret = pin.trim()
    if (!id || !secret) {
      setError(useEmail ? 'Enter your email and PIN.' : 'Enter your mobile number and PIN.')
      return
    }
    if (!useEmail && !isValidMobile(country, id)) {
      setError(`Enter a valid ${countryOf(country).name} mobile number.`)
      return
    }
    setError(null)
    setLoading(true)
    try {
      const user = await pinLogin(id, secret, useEmail ? undefined : country)
      storage.set(LAST_COUNTRY_KEY, country)
      toast.success(MESSAGES.success.signedIn)
      navigate(from ?? landingPathForRole(user.role), { replace: true })
    } catch (err) {
      setError(
        err instanceof ApiError
          ? ((err.errors && Object.values(err.errors)[0]?.[0]) ?? err.message)
          : 'Sign in failed. Check your mobile and PIN.',
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        void handleSubmit()
      }}
      className="space-y-3"
    >
      {useEmail ? (
        <div className="space-y-1.5">
          <Label htmlFor="mobile">Email</Label>
          <Input id="mobile" type="email" autoComplete="username" value={mobile} onChange={(e) => setMobile(e.target.value.trim())} placeholder="you@example.com" />
        </div>
      ) : (
        <PhoneField id="mobile" country={country} onCountryChange={setCountry} mobile={mobile} onMobileChange={setMobile} autoComplete="username" />
      )}
      <div className="space-y-1.5">
        <Label htmlFor="pin">PIN</Label>
        <PasswordInput
          id="pin"
          inputMode="numeric"
          autoComplete="current-password"
          value={pin}
          onChange={(e) => setPin(e.target.value)}
          placeholder="Your PIN"
          maxLength={8}
        />
        <div className="flex justify-end">
          <ForgotPinLink
            mobile={useEmail ? '' : mobile}
            country={country}
            onReset={(m, p, c) => {
              setUseEmail(false)
              setCountry(c)
              setMobile(m)
              setPin(p)
            }}
          />
        </div>
      </div>

      {error && (
        <p role="alert" className="text-center text-caption text-danger">
          {error}
        </p>
      )}

      <Button type="submit" fullWidth isLoading={loading} leftIcon={submitIcon}>
        {submitLabel}
      </Button>

      <button
        type="button"
        onClick={() => {
          setUseEmail((v) => !v)
          setMobile('')
          setError(null)
        }}
        className="w-full text-center text-small text-text-muted hover:text-foreground hover:underline"
      >
        {useEmail ? 'Sign in with mobile number' : 'Sign in with email instead'}
      </button>
    </form>
  )
}
