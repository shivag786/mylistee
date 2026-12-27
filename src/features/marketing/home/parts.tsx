import type { ReactNode } from 'react'
import { Check } from 'lucide-react'
import { cn } from '@/utils/cn'

/** The page column every band shares. */
export function Wrap({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('mx-auto w-full max-w-[1160px]', className)}>{children}</div>
}

/** A full-width band of the page. */
export function Band({ children, className, id, label }: { children: ReactNode; className?: string; id?: string; label?: string }) {
  return (
    <section id={id} aria-label={label} className={cn('scroll-mt-4 px-[18px] py-[clamp(44px,5.5vw,76px)]', className)}>
      <Wrap>{children}</Wrap>
    </section>
  )
}

export const H2 = 'font-heading text-[clamp(29px,3.6vw,42px)] font-black leading-[1.1] tracking-[-0.015em] text-balance'
export const H2_SMALL = 'font-heading text-[28px] font-black leading-[1.15]'
export const CTA = 'inline-flex h-14 items-center justify-center gap-2.5 whitespace-nowrap rounded-[14px] px-6 text-[17px] font-bold transition hover:-translate-y-0.5'
export const FIELD = 'h-[54px] w-full rounded-[14px] border bg-surface px-4 text-[17px] text-foreground outline-none focus-visible:ring-2 focus-visible:ring-primary'

export function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className={cn('size-6 shrink-0', className)}>
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.030-.967-.273-.099-.471-.148-.670.150-.197.297-.767.966-.940 1.164-.173.199-.347.223-.644.075-.297-.150-1.255-.463-2.390-1.475-.883-.788-1.480-1.761-1.653-2.059-.173-.297-.018-.458.130-.606.134-.133.298-.347.446-.520.149-.174.198-.298.298-.497.099-.198.050-.371-.025-.520-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.510-.173-.008-.371-.010-.570-.010-.198 0-.520.074-.792.372-.272.297-1.040 1.016-1.040 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.200 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.360.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.570-.347m-5.421 7.403h-.004a9.870 9.870 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.860 9.860 0 01-1.510-5.260c.001-5.450 4.436-9.884 9.888-9.884 2.640 0 5.122 1.030 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.450-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.050 0C5.495 0 .160 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.890-5.335 11.893-11.893a11.821 11.821 0 00-3.480-8.413z" />
    </svg>
  )
}

/** Google Play's own coloured mark on a black button. */
export function GooglePlayButton({ href, app, className }: { href: string; app: string; className?: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener"
      aria-label={`Get ${app} on Google Play`}
      className={cn('inline-flex h-[62px] items-center gap-3 whitespace-nowrap rounded-[14px] border border-white/35 bg-[#101416] pl-[15px] pr-5 text-white transition hover:-translate-y-0.5', className)}
    >
      <svg viewBox="0 0 24 24" className="size-8 shrink-0" strokeWidth="1" strokeLinejoin="round" aria-hidden>
        <path d="M3.600 2.400V21.600L13 12z" fill="#4285f4" stroke="#4285f4"/><path d="M3.600 2.400L16.200 8.800 13 12z" fill="#ea4335" stroke="#ea4335"/><path d="M3.600 21.600L16.200 15.200 13 12z" fill="#34a853" stroke="#34a853"/><path d="M16.200 8.800L21.600 12 16.200 15.200 13 12z" fill="#fbbc04" stroke="#fbbc04"/>
      </svg>
      <span className="leading-tight">
        <span className="block text-[13px] text-white/80">Get it on Google Play</span>
        <b className="block font-heading text-[19px] font-extrabold leading-tight">{app}</b>
      </span>
    </a>
  )
}

/** A ticked list in the colour of its parent. */
export function Ticks({ items, className, tick }: { items: string[]; className?: string; tick?: string }) {
  return (
    <ul className={className}>
      {items.map((t) => (
        <li key={t} className="flex gap-2.5">
          <Check className={cn('mt-0.5 size-[21px] shrink-0', tick)} strokeWidth={2.6} aria-hidden />
          <span>{t}</span>
        </li>
      ))}
    </ul>
  )
}

/** A real app screen in a phone frame. */
export function AppScreen({ src, alt, className }: { src: string; alt: string; className?: string }) {
  return (
    <div className={cn('h-max overflow-hidden rounded-[38px] border-8 border-foreground bg-foreground', className)}>
      <img src={src} alt={alt} width={600} height={1194} loading="lazy" decoding="async" className="block h-auto w-full rounded-[29px]" />
    </div>
  )
}
