import { useMemo, useState, type ReactNode } from 'react'
import { MapPin, Store } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { apiClient } from '@/services/apiClient'

/* ------------------------------------------------------------------ */
/* Colours: a bright, friendly set used across the marketing pages.    */
/* ------------------------------------------------------------------ */
export const ACCENTS = [
  { soft: 'bg-rose-50', icon: 'bg-rose-500', text: 'text-rose-600', ring: 'hover:ring-rose-200', grad: 'from-rose-500 to-orange-400' },
  { soft: 'bg-amber-50', icon: 'bg-amber-400', text: 'text-amber-600', ring: 'hover:ring-amber-200', grad: 'from-amber-400 to-yellow-300' },
  { soft: 'bg-emerald-50', icon: 'bg-emerald-500', text: 'text-emerald-600', ring: 'hover:ring-emerald-200', grad: 'from-emerald-500 to-lime-400' },
  { soft: 'bg-sky-50', icon: 'bg-sky-500', text: 'text-sky-600', ring: 'hover:ring-sky-200', grad: 'from-sky-500 to-cyan-400' },
  { soft: 'bg-violet-50', icon: 'bg-violet-500', text: 'text-violet-600', ring: 'hover:ring-violet-200', grad: 'from-violet-500 to-fuchsia-400' },
  { soft: 'bg-orange-50', icon: 'bg-orange-500', text: 'text-orange-600', ring: 'hover:ring-orange-200', grad: 'from-orange-500 to-amber-400' },
] as const
export const accent = (i: number) => ACCENTS[i % ACCENTS.length]

/** Soft colour blobs behind a hero. */
export function Blobs({ className = '' }: { className?: string }) {
  return (
    <div aria-hidden className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}>
      <div className="absolute -left-24 -top-24 size-[380px] rounded-full bg-amber-300/40 blur-3xl" />
      <div className="absolute -right-20 top-10 size-[420px] rounded-full bg-rose-300/35 blur-3xl" />
      <div className="absolute bottom-[-120px] left-1/3 size-[380px] rounded-full bg-emerald-300/35 blur-3xl" />
    </div>
  )
}

/** A phone frame around a real app screenshot. */
export function RealPhone({ src, alt, className = '', children }: { src?: string; alt: string; className?: string; children?: ReactNode }) {
  return (
    <div className={`relative w-[270px] shrink-0 rounded-[2.6rem] bg-neutral-900 p-2.5 shadow-[0_40px_90px_-25px_rgba(15,23,42,0.55)] ring-1 ring-black/10 ${className}`}>
      <div className="absolute left-1/2 top-4 z-20 h-5 w-20 -translate-x-1/2 rounded-full bg-neutral-900" aria-hidden />
      <div className="relative aspect-[600/1194] overflow-hidden rounded-[2.1rem] bg-white">
        {src && <img src={src} alt={alt} className="absolute inset-0 size-full object-cover object-top" loading="lazy" decoding="async" />}
        {children}
      </div>
    </div>
  )
}

export const SHOTS = {
  shop: '/marketing/app-shop.webp',
  menu: '/marketing/app-shop-menu.webp',
}

/* ------------------------------------------------------------------ */
/* Live data from listee.org: shops by city                             */
/* ------------------------------------------------------------------ */
interface LiveShop {
  id: string
  slug: string
  name: string
  category: string | null
  city: string | null
  area: string | null
  coverImage: string | null
  logo: string | null
  rating: number
  offerCount: number
  isOpen: boolean
}
const titleCase = (s: string) => s.trim().toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase())
function useLiveShops() {
  return useQuery({
    queryKey: ['marketing', 'shops'],
    queryFn: () => apiClient.get<LiveShop[]>('businesses', { query: { perPage: 50 }, auth: false }),
    staleTime: 10 * 60_000,
  })
}

/** All vendors, city by city, with their real photos. */
export function LiveShops({ city: only }: { city?: string } = {}) {
  const { data } = useLiveShops()
  // Shops with photos first, open ones before closed — the grid opens with real images.
  const shops = useMemo(
    () => (Array.isArray(data) ? [...data] : []).sort((a, b) => Number(!!b.coverImage) - Number(!!a.coverImage) || Number(b.isOpen) - Number(a.isOpen)),
    [data],
  )
  const cities = useMemo(() => {
    const m = new Map<string, number>()
    shops.forEach((s) => {
      const c = titleCase(s.city ?? 'Other') || 'Other'
      m.set(c, (m.get(c) ?? 0) + 1)
    })
    return [...m.entries()].sort((a, b) => b[1] - a[1])
  }, [shops])
  const [city, setCity] = useState<string>(only ? titleCase(only) : 'All')
  const list = city === 'All' ? shops : shops.filter((s) => titleCase(s.city ?? 'Other') === city)

  if (list.length === 0) return null
  return (
    <div>
      <div className={`flex flex-wrap justify-center gap-2 ${only ? 'hidden' : ''}`}>
        {[['All', shops.length] as [string, number], ...cities].map(([c, n], i) => (
          <button
            key={c}
            type="button"
            onClick={() => setCity(c)}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-small font-semibold transition ${
              city === c ? `${accent(i).icon} text-white shadow` : 'bg-white text-foreground ring-1 ring-black/10 hover:ring-black/20'
            }`}
          >
            <MapPin className="size-3.5" aria-hidden /> {c} <span className="opacity-70">{n}</span>
          </button>
        ))}
      </div>
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {list.slice(0, 12).map((s, i) => (
          <a key={s.id} href={`/b/${s.slug}`} className="group overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-black/5 transition hover:-translate-y-1 hover:shadow-xl">
            <div className={`relative h-32 bg-gradient-to-br ${accent(i).grad}`}>
              {s.coverImage && <img src={s.coverImage} alt="" loading="lazy" className="size-full object-cover transition duration-500 group-hover:scale-105" />}
              <span className={`absolute left-3 top-3 rounded-full px-2.5 py-1 text-[11px] font-bold ${s.isOpen ? 'bg-emerald-500 text-white' : 'bg-white/90 text-neutral-700'}`}>
                {s.isOpen ? 'Open now' : 'Closed'}
              </span>
            </div>
            <div className="relative px-4 pb-4 pt-7">
              <span className="absolute -top-6 left-4 grid size-12 place-items-center overflow-hidden rounded-2xl bg-white shadow ring-2 ring-white">
                {s.logo ? <img src={s.logo} alt="" className="size-full object-cover" loading="lazy" /> : <Store className="size-5 text-text-muted" />}
              </span>
              <p className="line-clamp-1 font-bold text-foreground">{s.name}</p>
              <p className="line-clamp-1 text-small text-text-secondary">{[s.category, titleCase(s.city ?? '')].filter(Boolean).join(' · ')}</p>
            </div>
          </a>
        ))}
      </div>
    </div>
  )
}

/** The little green "live" pill. */
export function LivePill({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1.5 text-small font-bold text-emerald-700 ring-1 ring-emerald-200">
      <span className="relative flex size-2.5">
        <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-75" />
        <span className="relative inline-flex size-2.5 rounded-full bg-emerald-500" />
      </span>
      {children}
    </span>
  )
}

