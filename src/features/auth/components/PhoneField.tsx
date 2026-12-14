import { forwardRef } from 'react'
import { ChevronDown } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { COUNTRIES, cleanMobile, countryOf } from '../countries'
import { cn } from '@/utils/cn'

interface PhoneFieldProps {
  id: string
  label?: string
  country: string
  onCountryChange: (iso: string) => void
  mobile: string
  onMobileChange: (digits: string) => void
  autoFocus?: boolean
  disabled?: boolean
  autoComplete?: string
}

/**
 * Country code (India first) and the mobile number, digits only. The code is a
 * real <select> laid over a small "🇮🇳 +91" badge, so phones get their own
 * picker and screen readers hear "Country code".
 */
export const PhoneField = forwardRef<HTMLInputElement, PhoneFieldProps>(function PhoneField(
  { id, label = 'Mobile number', country, onCountryChange, mobile, onMobileChange, autoFocus, disabled, autoComplete = 'tel-national' },
  ref,
) {
  const c = countryOf(country)

  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="flex gap-2">
        <div
          className={cn(
            'relative flex h-13 shrink-0 items-center gap-1 rounded-input border border-border bg-surface px-3 text-body font-medium text-foreground focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20',
            disabled && 'opacity-60',
          )}
        >
          <span aria-hidden>{c.flag}</span>
          <span>+{c.dial}</span>
          <ChevronDown className="size-4 text-text-muted" aria-hidden />
          <select
            aria-label="Country code"
            value={c.iso}
            disabled={disabled}
            onChange={(e) => {
              onCountryChange(e.target.value)
              onMobileChange(cleanMobile(e.target.value, mobile))
            }}
            className="absolute inset-0 cursor-pointer opacity-0"
          >
            {COUNTRIES.map((o) => (
              <option key={o.iso} value={o.iso}>
                {o.flag} {o.name} (+{o.dial})
              </option>
            ))}
          </select>
        </div>
        <Input
          ref={ref}
          id={id}
          inputMode="tel"
          autoComplete={autoComplete}
          autoFocus={autoFocus}
          disabled={disabled}
          maxLength={c.max + 6}
          placeholder={`${c.min === c.max ? c.max : `${c.min}–${c.max}`}-digit mobile`}
          value={mobile}
          onChange={(e) => onMobileChange(cleanMobile(c.iso, e.target.value))}
          className="min-w-0 flex-1"
        />
      </div>
    </div>
  )
})
