import { useId, useState } from 'react'
import { CheckCircle2 } from 'lucide-react'
import { cn } from '@/utils/cn'
import { isPhone, useEnquiry } from '../enquiryService'
import { useSupport } from '../useSupport'
import { Reveal } from '../ui'
import { Band, CTA, FIELD, H2, WhatsAppIcon } from './parts'
import { prettyPhone } from './text'

export const HOME_FAQS: [string, string][] = [
  ['Does Listee take a commission?', 'No. You keep the full order value. Online payments only carry the payment gateway fee.'],
  ['Do I need a computer or a machine?', 'No. Any Android phone works. A thermal printer is optional.'],
  ['Is it in Hindi too?', 'Yes, Hindi and English, for you and your staff.'],
  ['Will you help me set it up?', 'Yes. Send us a WhatsApp message and we set up your menu with you.'],
]

function Labelled({ label, ...input }: { label: string } & React.ComponentProps<'input'>) {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[15px] font-semibold">{label}</label>
      <input id={id} className={cn(FIELD, 'border-mkt-deep-line')} {...input} />
    </div>
  )
}

/** Hidden from people, bots fill it. */
const Honeypot = ({ value, onChange }: { value: string; onChange: (v: string) => void }) => (
  <input className="hidden" tabIndex={-1} autoComplete="off" value={value} onChange={(e) => onChange(e.target.value)} aria-hidden />
)

function DemoForm() {
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [shop, setShop] = useState('')
  const [website, setWebsite] = useState('')
  const { send, sending, done, error } = useEnquiry()

  if (done) {
    return (
      <div role="status" className="flex min-w-0 flex-[1_1_320px] flex-col items-center gap-3 self-center rounded-[28px] bg-surface px-6 py-12 text-center text-foreground">
        <CheckCircle2 className="size-14 text-primary" aria-hidden />
        <p className="font-heading text-[26px] font-black">Thank you, {name.trim()}</p>
        <p className="text-[17px] text-text-secondary">We call you back within one working day.</p>
      </div>
    )
  }
  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        void send({ name, phone, businessName: shop, topic: 'shop', website })
      }}
      className="flex min-w-0 flex-[1_1_320px] flex-col gap-[15px] rounded-[28px] bg-surface px-6 py-[26px] text-foreground"
    >
      <h3 className="font-heading text-[26px] font-black leading-[1.15]">Ask for a free demo</h3>
      <Labelled label="Your name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={100} />
      <Labelled label="Mobile number" value={phone} onChange={(e) => setPhone(e.target.value)} type="tel" inputMode="tel" autoComplete="tel" maxLength={20} />
      <Labelled label="Shop name and city" value={shop} onChange={(e) => setShop(e.target.value)} autoComplete="organization" maxLength={120} />
      <Honeypot value={website} onChange={setWebsite} />
      {error && <p role="alert" className="text-[15px] font-semibold text-danger">{error}</p>}
      <button type="submit" disabled={sending} className={cn(CTA, 'bg-primary text-[18px] text-primary-foreground disabled:opacity-60')}>
        {sending ? 'Sending…' : 'Send my enquiry'}
      </button>
      <p className="text-[15px] text-text-secondary">We call you back within one working day.</p>
    </form>
  )
}

export function ContactSection() {
  const { wa, whatsapp, email } = useSupport()
  return (
    <Band id="contact" className="bg-mkt-deep text-white">
      <div className="flex flex-wrap items-start gap-x-[60px] gap-y-[34px]">
        <Reveal className="min-w-0 flex-[1.2_1_340px]">
          <h2 className={H2}>Talk to us, we will set it up with you</h2>
          {wa && (
            <a href={wa} target="_blank" rel="noopener" className="mt-[22px] flex items-center gap-4 rounded-[20px] bg-whatsapp px-5 py-[18px] text-whatsapp-foreground transition hover:-translate-y-0.5">
              <WhatsAppIcon className="size-11" />
              <span className="min-w-0">
                <span className="block text-[16px] font-semibold">Message us on WhatsApp</span>
                <b className="block whitespace-nowrap font-heading text-[clamp(23px,2.6vw,29px)] font-black leading-[1.15]">{prettyPhone(whatsapp)}</b>
              </span>
            </a>
          )}
          <p className="mb-[26px] mt-4 text-[17px] text-mkt-on-deep">
            Or write to <a href={`mailto:${email}`} className="font-semibold text-white underline underline-offset-2">{email}</a>
          </p>
          {HOME_FAQS.map(([q, a], i) => (
            <details key={q} open={i === 0} className="border-t border-mkt-deep-line/60 py-1">
              <summary className="cursor-pointer py-3 text-[17px] font-semibold">{q}</summary>
              <p className="mb-3.5 text-[16px] text-mkt-on-deep">{a}</p>
            </details>
          ))}
        </Reveal>
        <DemoForm />
      </div>
    </Band>
  )
}

/** A city with no shops yet: name the shop you would like to see here. */
export function InviteShop({ city }: { city: string }) {
  const [shop, setShop] = useState('')
  const [phone, setPhone] = useState('')
  const [website, setWebsite] = useState('')
  const { send, sending, done, error, setError } = useEnquiry()

  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (shop.trim().length < 2 || !isPhone(phone)) {
      setError('Please tell us the shop and a 10-digit mobile number.')
      return
    }
    void send({ name: `Visitor in ${city}`, phone, city, topic: 'other', message: `Please invite this shop: ${shop.trim()}`, website })
  }

  return (
    <section className="flex flex-wrap items-center gap-x-10 gap-y-6 rounded-[28px] bg-gold px-[26px] py-8 text-mkt-on-gold">
      <div className="min-w-0 flex-[1_1_300px]">
        <h2 className="font-heading text-[clamp(28px,4vw,38px)] font-black leading-[1.1] text-balance">Which shop should open first in {city}?</h2>
        <p className="mt-2.5 max-w-[42ch] text-[17px]">Listee has no shops here yet. Name the one you love and we will invite them.</p>
      </div>
      {done ? (
        <p role="status" className="min-w-0 flex-[1_1_300px] font-heading text-[24px] font-black">Thank you! We will invite {shop.trim()}.</p>
      ) : (
        <form noValidate onSubmit={submit} className="flex min-w-0 flex-[1_1_300px] flex-col gap-3">
          <Labelled label="Your favourite shop" value={shop} onChange={(e) => setShop(e.target.value)} placeholder="Shop name and area" maxLength={200} />
          <Labelled label="Your phone number" value={phone} onChange={(e) => setPhone(e.target.value)} type="tel" inputMode="tel" autoComplete="tel" maxLength={20} />
          <Honeypot value={website} onChange={setWebsite} />
          {error && <p role="alert" className="text-[15px] font-semibold">{error}</p>}
          <button type="submit" disabled={sending} className={cn(CTA, 'mt-1.5 bg-foreground text-white disabled:opacity-60')}>{sending ? 'Sending…' : 'Invite this shop'}</button>
        </form>
      )}
    </section>
  )
}
