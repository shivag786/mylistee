import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { LogIn } from 'lucide-react'
import { Logo } from '@/components/icons/Logo'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { PasswordInput } from '@/components/forms/PasswordInput'
import { LegalFooter } from '@/components/navigation/LegalFooter'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { staffHome } from '@/features/owner/staffAccess'
import { fadeInUp } from '@/animations'
import { MESSAGES } from '@/constants/messages'
import { ROUTES } from '@/constants/routes'
import { usePageTitle } from '@/hooks/usePageTitle'
import { ApiError } from '@/types/api'
import { toast } from '@/utils/toast'

const digits = (v: string, max: number) => v.replace(/\D/g, '').slice(0, max)

/**
 * A shop's staff signing in to bill on the web: their own mobile and PIN, and
 * today's code, which only the owner sees on the dashboard. They are signed out
 * when that code ends, early next morning.
 */
export function StaffLoginPage() {
  usePageTitle('Staff sign in')
  const { staffLogin } = useAuth()
  const navigate = useNavigate()
  const [mobile, setMobile] = useState('')
  const [pin, setPin] = useState('')
  const [code, setCode] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit() {
    if (!/^[6-9]\d{9}$/.test(mobile)) return setError('Enter your 10-digit mobile number.')
    if (pin.length < 4) return setError('Enter your PIN.')
    if (code.length !== 6) return setError('Today’s code has 6 digits. Ask the owner for it.')
    setError(null)
    setLoading(true)
    try {
      const user = await staffLogin(mobile, pin, code)
      toast.success(`Signed in as ${user.name}`)
      navigate(staffHome(user), { replace: true })
    } catch (err) {
      setError(err instanceof ApiError ? ((err.errors && Object.values(err.errors)[0]?.[0]) ?? err.message) : MESSAGES.errors.generic)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-background px-6 py-10">
      <motion.div variants={fadeInUp} initial="hidden" animate="visible" className="flex flex-col items-center gap-3 text-center">
        <Logo size={56} />
        <h1 className="text-title font-bold text-foreground">Staff sign in</h1>
        <p className="max-w-xs text-body text-text-secondary">For waiters, cashiers and managers. The owner gives you today’s code.</p>
      </motion.div>

      <motion.form
        variants={fadeInUp}
        initial="hidden"
        animate="visible"
        transition={{ delay: 0.08 }}
        className="w-full max-w-sm space-y-4"
        onSubmit={(e) => {
          e.preventDefault()
          void submit()
        }}
      >
        <div className="space-y-1.5">
          <Label htmlFor="sl-mobile">Your mobile number</Label>
          <Input id="sl-mobile" inputMode="numeric" autoComplete="username" value={mobile} placeholder="10 digits" onChange={(e) => setMobile(digits(e.target.value.replace(/^\+?91(?=\d{10})/, ''), 10))} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="sl-pin">Your PIN</Label>
          <PasswordInput id="sl-pin" inputMode="numeric" autoComplete="current-password" value={pin} placeholder="4 to 6 digits" maxLength={6} onChange={(e) => setPin(digits(e.target.value, 6))} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="sl-code">Today’s code from the owner</Label>
          <Input
            id="sl-code"
            inputMode="numeric"
            autoComplete="off"
            value={code}
            placeholder="6 digits"
            className="text-center text-title font-extrabold tracking-[0.3em] placeholder:text-body placeholder:font-normal placeholder:tracking-normal"
            onChange={(e) => setCode(digits(e.target.value, 6))}
          />
        </div>

        {error && (
          <p role="alert" className="text-center text-caption text-danger">
            {error}
          </p>
        )}

        <Button type="submit" fullWidth isLoading={loading} leftIcon={<LogIn className="size-4" aria-hidden />}>
          Sign in
        </Button>

        <p className="text-center text-caption text-text-secondary">
          Forgot your PIN? The owner can set a new one in Staff.
        </p>
        <p className="text-center text-caption text-text-secondary">
          Are you the owner?{' '}
          <Link to={ROUTES.ownerLogin} className="font-medium text-primary hover:underline">
            Owner sign in
          </Link>
        </p>
      </motion.form>
      <LegalFooter className="w-full border-0 bg-transparent py-0" />
    </div>
  )
}
