import { useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import samosa from '@/assets/loot/samosa.webp'
import { Button } from '@/components/ui/button'
import { LOOT_WORDS } from '../lootWords'
import type { LootLanguage } from '../types'
import { LootDialog } from './LootDialog'

interface LootCardProps {
  slug: string
  /** The one the admin chose. */
  language: LootLanguage
  onMenu: () => void
}

/** The way into Listee Loot on a shop's page, where the admin turned it on. */
export function LootCard({ slug, language, onMenu }: LootCardProps) {
  const reduce = useReducedMotion()
  const [open, setOpen] = useState(false)
  const t = LOOT_WORDS[language]

  return (
    <section
      lang={language}
      aria-label={t.name}
      className="flex items-center gap-3 rounded-card bg-gold-soft p-3 pr-4 text-foreground sm:gap-5 sm:p-4 sm:pr-6"
    >
      <motion.img
        src={samosa}
        alt=""
        width={96}
        height={96}
        loading="lazy"
        animate={reduce ? undefined : { rotate: [-5, 5, -5], y: [0, -5, 0] }}
        transition={{ duration: 1.1, repeat: Infinity, ease: 'easeInOut' }}
        className="size-20 shrink-0 object-contain sm:size-24"
      />
      <div className="min-w-0 flex-1">
        <h2 className="text-body-lg font-extrabold leading-tight sm:text-title">{t.cardTitle}</h2>
        <p className="text-caption text-text-secondary">{t.cardLine}</p>
      </div>
      <Button size="md" onClick={() => setOpen(true)} className="shrink-0">
        {t.play}
      </Button>
      <LootDialog
        open={open}
        onClose={() => setOpen(false)}
        slug={slug}
        language={language}
        onMenu={() => {
          setOpen(false)
          onMenu()
        }}
      />
    </section>
  )
}
