import type { ReactNode } from 'react'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion'
import { Card } from '@/components/ui/card'

/** A part of a page in a card: open, so everything is seen, and folded by a tap to scroll less. */
export function FoldCard({
  title,
  hint,
  children,
}: {
  title: string
  hint?: string
  children: ReactNode
}) {
  return (
    <Card padding="sm" className="py-0 sm:px-5">
      <Accordion type="single" collapsible defaultValue="open">
        <AccordionItem value="open">
          <AccordionTrigger className="min-h-12 items-center hover:no-underline">
            <span className="min-w-0">
              <span className="block text-body-lg font-bold text-foreground">{title}</span>
              {hint && (
                <span className="block text-caption font-normal text-text-secondary">{hint}</span>
              )}
            </span>
          </AccordionTrigger>
          <AccordionContent className="space-y-4">{children}</AccordionContent>
        </AccordionItem>
      </Accordion>
    </Card>
  )
}
