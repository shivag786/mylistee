import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { AlertTriangle, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog'
import { ROUTES } from '@/constants/routes'
import { useAppConfig } from '@/hooks/useAppConfig'
import { ownerKeys } from '@/features/owner/hooks/useOwner'
import { isOwnerModuleEnabled } from '@/features/owner/ownerNav'
import { ownerService } from '@/features/owner/services/ownerService'
import type { DailyIdea, DashboardData } from '@/features/owner/types'
import { IdeaArt } from './IdeaArt'
import { IDEA_COPY, lossLine } from './dailyIdeas'

/**
 * Today's way to sell more: a card on the dashboard, and the ideas once as a
 * popup (the server remembers who saw it, so it never opens again). The popup
 * goes through every idea and then closes by itself.
 */
export function DailyIdeaSection({ data }: { data: DailyIdea }) {
  const qc = useQueryClient()
  const reduce = useReducedMotion()
  const { data: config } = useAppConfig()
  const [index, setIndex] = useState(0)
  const [open, setOpen] = useState(data.showPopup)
  /** Ideas looked at in the popup, this one included. */
  const [seen, setSeen] = useState(1)
  const marked = useRef(false)

  const ideas = data.ideas.filter(
    (k) => IDEA_COPY[k] && isOwnerModuleEnabled(config?.ownerModules, IDEA_COPY[k].module),
  )
  const has = ideas.length > 0

  useEffect(() => {
    if (!data.showPopup || !has || marked.current) return
    marked.current = true
    // Coming back to the dashboard must not open it again.
    qc.setQueryData<DashboardData>(ownerKeys.dashboard, (old) =>
      old?.dailyIdea ? { ...old, dailyIdea: { ...old.dailyIdea, showPopup: false } } : old,
    )
    ownerService.dailyIdeaSeen().catch(() => undefined)
  }, [data.showPopup, has, qc])

  if (!has) return null

  const idea = ideas[index % ideas.length]
  const copy = IDEA_COPY[idea]
  const loss = lossLine(data)
  const next = () => setIndex((i) => (i + 1) % ideas.length)
  const last = seen >= ideas.length
  function nextInPopup() {
    if (last) return setOpen(false)
    setSeen(seen + 1)
    next()
  }
  const swap = {
    initial: reduce ? false : { opacity: 0, x: 16 },
    animate: { opacity: 1, x: 0 },
    transition: { duration: 0.2 },
  } as const

  return (
    <>
      <Card
        padding="none"
        className="overflow-hidden"
        role="region"
        aria-label="Today’s way to sell more"
      >
        <div className="flex flex-col sm:flex-row">
          <IdeaArt idea={idea} className="h-33 shrink-0 py-2 sm:h-auto sm:w-60 lg:w-65" />
          <div className="flex min-w-0 flex-1 flex-col justify-center gap-2.5 p-5">
            <div className="flex min-h-8 items-center justify-between gap-2">
              <p className="text-caption font-semibold text-text-secondary">
                Today’s way to sell more
              </p>
              {ideas.length > 1 && (
                <button
                  type="button"
                  onClick={next}
                  className="-my-2 -mr-2 h-11 shrink-0 px-2 text-caption font-bold text-foreground underline underline-offset-4"
                >
                  Next idea
                </button>
              )}
            </div>
            <motion.div key={idea} {...swap} className="space-y-2">
              <h2 className="text-body-lg font-extrabold text-foreground">{copy.title}</h2>
              <p className="text-caption text-text-secondary">{copy.text}</p>
              <p className="flex items-start gap-1.5 text-caption font-semibold text-primary-active">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden /> {copy.risk}
              </p>
            </motion.div>
            <div className="mt-1 flex flex-wrap gap-2.5">
              <Button asChild size="md" variant="secondary">
                <Link to={copy.to}>{copy.cta}</Link>
              </Button>
              <Button asChild size="md" variant="outline">
                <Link to={ROUTES.owner.growSales}>All ways to grow</Link>
              </Button>
            </div>
          </div>
        </div>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          showCloseButton={false}
          className="top-auto bottom-0 left-0 max-h-[96dvh] max-w-full translate-x-0 translate-y-0 gap-0 overflow-y-auto rounded-t-dialog rounded-b-none border-0 bg-surface p-0 sm:top-[50%] sm:bottom-auto sm:left-[50%] sm:max-w-115 sm:translate-x-[-50%] sm:translate-y-[-50%] sm:rounded-dialog"
        >
          <IdeaArt idea={idea} className="h-40 py-3 sm:h-50" />
          <DialogClose className="absolute right-3 top-3 grid size-11 place-items-center rounded-full bg-surface text-foreground shadow-soft outline-none focus-visible:ring-2 focus-visible:ring-primary">
            <X className="size-5" aria-hidden />
            <span className="sr-only">Close</span>
          </DialogClose>
          <div className="flex flex-col gap-3.5 p-6 pt-5">
            <div className="flex items-center gap-3 rounded-card bg-danger-soft px-4 py-3">
              {loss.big ? (
                <span className="shrink-0 text-title font-extrabold leading-none text-primary-active">
                  {loss.big}
                </span>
              ) : (
                <AlertTriangle className="size-6 shrink-0 text-primary-active" aria-hidden />
              )}
              <p className="text-caption font-semibold text-foreground">{loss.text}</p>
            </div>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={idea} {...swap} className="space-y-2">
                <DialogTitle className="text-subtitle font-extrabold leading-tight text-foreground">
                  {copy.title}
                </DialogTitle>
                <DialogDescription className="text-body text-text-secondary">
                  {copy.text}
                </DialogDescription>
                <p className="text-caption text-foreground">
                  <span className="font-bold text-primary-active">If you do nothing: </span>
                  {copy.risk}
                </p>
              </motion.div>
            </AnimatePresence>
            <Button asChild fullWidth>
              <Link to={copy.to}>{copy.cta}</Link>
            </Button>
            <div className="flex justify-between gap-3">
              {last ? (
                <span />
              ) : (
                <button
                  type="button"
                  onClick={nextInPopup}
                  className="h-11 text-caption font-bold text-foreground"
                >
                  Show another idea ({seen} of {ideas.length})
                </button>
              )}
              <DialogClose className="h-11 text-caption font-bold text-text-secondary">
                {last ? 'Done, close' : 'Not now'}
              </DialogClose>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
