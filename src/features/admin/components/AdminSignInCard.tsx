import { useState, type FormEvent } from 'react'
import { ShieldCheck } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { PasswordInput } from '@/components/forms/PasswordInput'
import { PhoneField } from '@/features/auth/components/PhoneField'
import { countryOf, formatMobile, isValidMobile, splitStoredPhone } from '@/features/auth/countries'
import { weakPinReason } from '@/features/auth/strongPin'
import { useAuth } from '@/features/auth/hooks/useAuth'
import type { AuthUser } from '@/features/auth/types'
import { apiClient } from '@/services/apiClient'
import { ApiError } from '@/types/api'
import { toast } from '@/utils/toast'

/**
 * The admin's own sign-in: the mobile number and PIN used on the login page.
 * Any change needs the current PIN, and signs every other device out.
 */
export function AdminSignInCard() {
  const { user, updateUser } = useAuth()
  const current = splitStoredPhone(user?.phone)
  const [country, setCountry] = useState(current.country)
  const [mobile, setMobile] = useState(current.mobile)
  const [newPin, setNewPin] = useState('')
  const [confirmPin, setConfirmPin] = useState('')
  const [currentPin, setCurrentPin] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const mobileChanged = mobile !== current.mobile || country !== current.country

  async function save(e: FormEvent) {
    e.preventDefault()
    setError(null)
    if (!isValidMobile(country, mobile)) return setError(`Enter a valid ${countryOf(country).name} mobile number.`)
    if (!mobileChanged && !newPin) return setError('Change the mobile number or type a new PIN.')
    if (newPin) {
      if (!/^\d{4,8}$/.test(newPin)) return setError('The new PIN is 4 to 8 digits.')
      const weak = weakPinReason(newPin)
      if (weak) return setError(weak)
      if (newPin !== confirmPin) return setError('The two new PINs do not match.')
    }
    if (!currentPin) return setError('Type your current PIN to save.')

    setSaving(true)
    try {
      const updated = await apiClient.post<AuthUser>('admin/account/sign-in', {
        currentPin,
        ...(mobileChanged ? { country, mobile } : {}),
        ...(newPin ? { newPin } : {}),
      })
      updateUser(updated)
      setNewPin('')
      setConfirmPin('')
      setCurrentPin('')
      toast.success('Sign-in details saved', 'Other devices were signed out.')
    } catch (err) {
      setError(err instanceof ApiError ? ((err.errors && Object.values(err.errors)[0]?.[0]) ?? err.message) : 'Could not save. Try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card elevation="soft" className="max-w-xl" padding="lg">
      <form onSubmit={save} className="space-y-3" noValidate>
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary-soft text-primary">
            <ShieldCheck className="size-5" aria-hidden />
          </span>
          <div>
            <p className="font-semibold text-foreground">Admin sign-in</p>
            <p className="text-caption text-text-secondary">
              The mobile number and PIN you sign in with.{' '}
              {user?.phone ? (
                <>
                  Now: <span className="font-semibold text-foreground">{formatMobile(current.country, current.mobile)}</span>
                </>
              ) : (
                'No mobile number saved yet.'
              )}
            </p>
          </div>
        </div>

        <PhoneField id="admin-mobile" label="Sign-in mobile" country={country} onCountryChange={setCountry} mobile={mobile} onMobileChange={setMobile} />

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="admin-newpin">New PIN (optional)</Label>
            <PasswordInput id="admin-newpin" inputMode="numeric" autoComplete="new-password" maxLength={8} placeholder="4 to 8 digits" value={newPin} onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ''))} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="admin-newpin2">Confirm new PIN</Label>
            <PasswordInput id="admin-newpin2" inputMode="numeric" autoComplete="new-password" maxLength={8} value={confirmPin} disabled={!newPin} onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, ''))} />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="admin-curpin">Current PIN</Label>
          <PasswordInput id="admin-curpin" inputMode="numeric" autoComplete="current-password" maxLength={32} placeholder="Needed to save" value={currentPin} onChange={(e) => setCurrentPin(e.target.value)} />
        </div>

        {error && (
          <p role="alert" className="text-caption text-danger">
            {error}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-small text-text-muted">Saving signs you out on every other device.</p>
          <Button type="submit" isLoading={saving}>
            Save sign-in
          </Button>
        </div>
      </form>
    </Card>
  )
}
