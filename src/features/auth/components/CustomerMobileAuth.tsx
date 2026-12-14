/**
 * Customer sign-in with a mobile number, shown when an admin has turned mobile
 * login on. The number carries its country code (India first).
 *
 * Two ways in, whichever the customer likes:
 * - OTP: a 6-digit code on WhatsApp. A new number then makes its PIN (and gives
 *   a name), so next time either way works. A new code can be asked for after
 *   30 seconds. Offered only while the admin has a WhatsApp login code set.
 * - PIN: mobile + PIN, with "Forgot PIN?".
 *
 * Without WhatsApp codes, new customers sign up with mobile + PIN as before
 * (Indian numbers only). The server checks everything again; nothing here is
 * what keeps an account safe.
 */
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { KeyRound, LogIn, MessageCircle, UserPlus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { PasswordInput } from '@/components/forms/PasswordInput'
import { useAppConfig } from '@/hooks/useAppConfig'
import { useAuth } from '../hooks/useAuth'
import { authService } from '../services/authService'
import { ApiError } from '@/types/api'
import { cn } from '@/utils/cn'
import type { AuthUser, OtpTicket } from '../types'
import { weakPinReason } from '../strongPin'
import { ForgotPinLink } from './ForgotPinDialog'
import { PhoneField } from './PhoneField'
import { DEFAULT_COUNTRY, cleanMobile, countryOf, formatMobile, isValidMobile } from '../countries'
import { storage } from '@/utils/storage'

/** The number last used on this device, so it is never typed twice. */
const LAST_MOBILE_KEY = 'listee.lastMobile'
const LAST_COUNTRY_KEY = 'listee.lastCountry'

type Mode = 'otp' | 'pin' | 'signup'

const PIN = /^\d{4,8}$/

function errorText(err: unknown, fallback = 'Something went wrong. Please try again.'): string {
  // Prefer the field message ("…already exists…") over the generic one.
  return err instanceof ApiError ? ((err.errors && Object.values(err.errors)[0]?.[0]) ?? err.message) : fallback
}

function ErrorLine({ error }: { error: string | null }) {
  if (!error) return null
  return (
    <p role="alert" className="text-center text-caption text-danger">
      {error}
    </p>
  )
}

export function CustomerMobileAuth({ onSignedIn }: { onSignedIn: (user: AuthUser) => void }) {
  const { data: config } = useAppConfig()
  const otpOn = Boolean(config?.auth?.otp)
  const [picked, setPicked] = useState<Mode | null>(null)
  const mode: Mode = picked ?? (otpOn ? 'otp' : 'pin')
  const [country, setCountry] = useState(() => countryOf(storage.get(LAST_COUNTRY_KEY)).iso)
  const [mobile, setMobile] = useState(() => cleanMobile(country, storage.get(LAST_MOBILE_KEY) ?? ''))

  function done(user: AuthUser) {
    storage.set(LAST_MOBILE_KEY, mobile)
    storage.set(LAST_COUNTRY_KEY, country)
    onSignedIn(user)
  }

  const tabs: [Mode, string][] = otpOn
    ? [
        ['otp', 'Login with OTP'],
        ['pin', 'Login with PIN'],
      ]
    : [
        ['pin', 'Sign in'],
        ['signup', 'New here?'],
      ]
  const phone = { country, onCountryChange: setCountry, mobile, onMobileChange: setMobile }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-1 rounded-xl bg-surface-muted p-1" role="tablist">
        {tabs.map(([m, label]) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={mode === m}
            onClick={() => setPicked(m)}
            className={cn(
              'rounded-lg py-1.5 text-caption font-medium transition-colors',
              mode === m ? 'bg-surface text-foreground shadow-soft' : 'text-text-secondary',
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {mode === 'otp' ? (
        <OtpPanel key="otp" {...phone} onDone={done} />
      ) : (
        <PinPanel key={mode} {...phone} signup={mode === 'signup'} otpOn={otpOn} onUseOtp={() => setPicked('otp')} onDone={done} />
      )}
    </div>
  )
}

interface PanelProps {
  country: string
  onCountryChange: (iso: string) => void
  mobile: string
  onMobileChange: (digits: string) => void
  onDone: (user: AuthUser) => void
}

/** Mobile → code on WhatsApp → (new number) name + PIN. */
function OtpPanel({ country, onCountryChange, mobile, onMobileChange, onDone }: PanelProps) {
  const { otpVerify, otpComplete } = useAuth()
  const [step, setStep] = useState<'phone' | 'code' | 'pin'>('phone')
  const [code, setCode] = useState('')
  const [ticket, setTicket] = useState<OtpTicket | null>(null)
  const [name, setName] = useState('')
  const [pin, setPin] = useState('')
  const [confirmPin, setConfirmPin] = useState('')
  const [resendAt, setResendAt] = useState(0)
  const [now, setNow] = useState(() => Date.now())
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const codeRef = useRef<HTMLInputElement>(null)

  const secondsLeft = Math.max(0, Math.ceil((resendAt - now) / 1000))
  useEffect(() => {
    if (step !== 'code' || resendAt <= Date.now()) return
    const timer = window.setInterval(() => setNow(Date.now()), 500)
    return () => window.clearInterval(timer)
  }, [step, resendAt, now])

  useEffect(() => {
    if (step === 'code') codeRef.current?.focus()
  }, [step])

  async function send() {
    setError(null)
    if (!isValidMobile(country, mobile)) return setError(`Enter a valid ${countryOf(country).name} mobile number.`)
    setLoading(true)
    try {
      const res = await authService.otpSend(country, mobile)
      setCode('')
      setStep('code')
      setNow(Date.now())
      setResendAt(Date.now() + res.resendIn * 1000)
    } catch (err) {
      setError(errorText(err, 'Could not send the code. Try again.'))
    } finally {
      setLoading(false)
    }
  }

  async function verify(value: string) {
    setError(null)
    if (!/^\d{6}$/.test(value)) return setError('Enter the 6-digit code from WhatsApp.')
    setLoading(true)
    try {
      const result = await otpVerify(country, mobile, value)
      if ('needsPin' in result) {
        setTicket(result)
        setName(result.name ?? '')
        setStep('pin')
        setLoading(false)
      } else {
        onDone(result)
      }
    } catch (err) {
      setCode('')
      setError(errorText(err))
      setLoading(false)
      codeRef.current?.focus()
    }
  }

  async function complete() {
    if (!ticket) return
    setError(null)
    if (ticket.isNew && name.trim().length < 2) return setError('Please enter your name.')
    if (!PIN.test(pin)) return setError('Your PIN is 4 to 8 digits.')
    const weak = weakPinReason(pin)
    if (weak) return setError(weak)
    if (pin !== confirmPin) return setError('The two PINs do not match.')
    setLoading(true)
    try {
      onDone(await otpComplete(ticket.ticket, name.trim() || null, pin))
    } catch (err) {
      const expired = err instanceof ApiError && Boolean(err.errors?.ticket)
      if (expired) {
        setTicket(null)
        setStep('phone')
      }
      setError(errorText(err))
      setLoading(false)
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    if (loading) return
    void (step === 'phone' ? send() : step === 'code' ? verify(code) : complete())
  }

  return (
    <form onSubmit={submit} className="space-y-3" noValidate>
      {step === 'phone' && (
        <>
          <PhoneField id="c-mobile" country={country} onCountryChange={onCountryChange} mobile={mobile} onMobileChange={onMobileChange} />
          <p className="text-small text-text-muted">We send a 6-digit code to this number on WhatsApp.</p>
        </>
      )}

      {step === 'code' && (
        <>
          <p className="text-center text-caption text-text-secondary">
            Code sent on WhatsApp to <span className="font-semibold text-foreground">{formatMobile(country, mobile)}</span>
            {' · '}
            <button
              type="button"
              className="font-semibold text-primary hover:underline"
              onClick={() => {
                setStep('phone')
                setError(null)
              }}
            >
              Change
            </button>
          </p>
          <div className="space-y-1.5">
            <Label htmlFor="c-code">Code from WhatsApp</Label>
            <Input
              ref={codeRef}
              id="c-code"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder="6 digits"
              value={code}
              onChange={(e) => {
                const next = e.target.value.replace(/\D/g, '').slice(0, 6)
                setCode(next)
                if (next.length === 6 && !loading) void verify(next)
              }}
              className="text-center font-mono text-body-lg tracking-[0.4em]"
            />
          </div>
        </>
      )}

      {step === 'pin' && ticket && (
        <>
          <div className="rounded-xl bg-success/10 px-3 py-2 text-center text-caption text-foreground">
            <KeyRound className="mr-1 inline size-4 text-success" aria-hidden />
            Number checked. {ticket.isNew ? 'Now make your PIN.' : 'Make a PIN to finish.'} Next time sign in with the PIN or a code.
          </div>
          {ticket.isNew && (
            <div className="space-y-1.5">
              <Label htmlFor="c-name">Your name</Label>
              <Input id="c-name" autoComplete="name" autoFocus value={name} onChange={(e) => setName(e.target.value)} />
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="c-newpin">Make your PIN</Label>
            <PasswordInput
              id="c-newpin"
              inputMode="numeric"
              autoComplete="new-password"
              autoFocus={!ticket.isNew}
              maxLength={8}
              placeholder="4 to 8 digits"
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="c-newpin2">Confirm PIN</Label>
            <PasswordInput
              id="c-newpin2"
              inputMode="numeric"
              autoComplete="new-password"
              maxLength={8}
              value={confirmPin}
              onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, ''))}
            />
          </div>
        </>
      )}

      <ErrorLine error={error} />

      <Button
        type="submit"
        fullWidth
        isLoading={loading}
        leftIcon={step === 'phone' ? <MessageCircle className="size-4" /> : step === 'code' ? <LogIn className="size-4" /> : <UserPlus className="size-4" />}
      >
        {step === 'phone' ? 'Get code on WhatsApp' : step === 'code' ? 'Verify & sign in' : 'Save PIN & sign in'}
      </Button>

      {step === 'code' &&
        (secondsLeft > 0 ? (
          <p className="text-center text-small text-text-muted" aria-live="polite">
            Resend code in 0:{String(secondsLeft).padStart(2, '0')}
          </p>
        ) : (
          <button
            type="button"
            onClick={() => void send()}
            disabled={loading}
            className="w-full text-center text-small font-semibold text-primary hover:underline disabled:opacity-50"
          >
            Resend code
          </button>
        ))}
    </form>
  )
}

/** Mobile + PIN; or, while WhatsApp codes are off, the old sign-up. */
function PinPanel({
  country,
  onCountryChange,
  mobile,
  onMobileChange,
  onDone,
  signup,
  otpOn,
  onUseOtp,
}: PanelProps & { signup: boolean; otpOn: boolean; onUseOtp: () => void }) {
  const { pinLogin, registerCustomer } = useAuth()
  const [name, setName] = useState('')
  const [pin, setPin] = useState('')
  const [confirmPin, setConfirmPin] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError(null)

    if (!isValidMobile(country, mobile)) return setError(`Enter a valid ${countryOf(country).name} mobile number.`)
    if (!PIN.test(pin)) return setError('Your PIN is 4 to 8 digits.')
    if (signup) {
      if (country !== DEFAULT_COUNTRY) return setError('Sign-up here is for Indian numbers only.')
      if (name.trim().length < 2) return setError('Please enter your name.')
      // Only when choosing one: an existing PIN must still work to sign in.
      const weak = weakPinReason(pin)
      if (weak) return setError(weak)
      if (pin !== confirmPin) return setError('The two PINs do not match.')
    }

    setLoading(true)
    try {
      onDone(signup ? await registerCustomer(name.trim(), mobile, pin) : await pinLogin(mobile, pin, country))
    } catch (err) {
      setError(errorText(err))
      setLoading(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3" noValidate>
      {signup && (
        <div className="space-y-1.5">
          <Label htmlFor="c-name">Your name</Label>
          <Input id="c-name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
      )}

      <PhoneField id="c-mobile" country={country} onCountryChange={onCountryChange} mobile={mobile} onMobileChange={onMobileChange} />

      <div className="space-y-1.5">
        <Label htmlFor="c-pin">{signup ? 'Choose a PIN' : 'PIN'}</Label>
        <PasswordInput
          id="c-pin"
          inputMode="numeric"
          autoComplete={signup ? 'new-password' : 'current-password'}
          maxLength={8}
          placeholder="4 to 8 digits"
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
        />
        {!signup && (
          <div className="flex justify-end">
            <ForgotPinLink
              mobile={mobile}
              country={country}
              onReset={(m, p, c) => {
                onCountryChange(c)
                onMobileChange(m)
                setPin(p)
              }}
            />
          </div>
        )}
      </div>

      {signup && (
        <div className="space-y-1.5">
          <Label htmlFor="c-pin2">Confirm PIN</Label>
          <PasswordInput
            id="c-pin2"
            inputMode="numeric"
            autoComplete="new-password"
            maxLength={8}
            value={confirmPin}
            onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, ''))}
          />
        </div>
      )}

      <ErrorLine error={error} />

      <Button type="submit" fullWidth isLoading={loading} leftIcon={signup ? <UserPlus className="size-4" /> : <LogIn className="size-4" />}>
        {signup ? 'Create account' : 'Sign in'}
      </Button>

      {otpOn && !signup && (
        <p className="text-center text-small text-text-muted">
          New here or no PIN yet?{' '}
          <button type="button" onClick={onUseOtp} className="font-semibold text-primary hover:underline">
            Get a code on WhatsApp
          </button>
        </p>
      )}
    </form>
  )
}
