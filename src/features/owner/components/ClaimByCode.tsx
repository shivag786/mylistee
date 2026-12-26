import { useState, type FormEvent } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { TicketCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { MESSAGES } from '@/constants/messages'
import { ApiError } from '@/types/api'
import { useFindOffer } from '../hooks/useRedemption'
import type { CustomerOffer } from '../services/redemptionService'
import { TakeOfferDialog } from './TakeOfferDialog'

/** As long as the codes the server makes (Reward::generateCode). */
const CODE_LENGTH = 6

/** Type the code from the customer's phone: whose offer it is comes up, to give it. */
export function ClaimByCode() {
  const reduce = useReducedMotion()
  const [code, setCode] = useState('')
  const [found, setFound] = useState<CustomerOffer | null>(null)
  const find = useFindOffer()

  function look(e: FormEvent) {
    e.preventDefault()
    if (code.length === CODE_LENGTH) find.mutate(code, { onSuccess: setFound })
  }

  return (
    <Card padding="sm" className="sm:p-5">
      <form onSubmit={look} className="space-y-2">
        <Label htmlFor="offer-code" className="flex items-center gap-1.5 text-body font-bold text-foreground">
          <TicketCheck className="size-5 text-primary" aria-hidden /> Customer’s code
        </Label>
        <div className="flex gap-2">
          <Input
            id="offer-code"
            value={code}
            onChange={(e) => {
              setCode(e.target.value.replace(/\D/g, '').slice(0, CODE_LENGTH))
              find.reset()
            }}
            placeholder="6-digit code"
            inputMode="numeric"
            autoComplete="off"
            aria-invalid={find.isError}
            aria-describedby="offer-code-note"
            className="h-12 min-w-0 flex-1 font-mono text-body-lg font-bold tracking-[0.2em] placeholder:font-sans placeholder:text-body placeholder:font-normal placeholder:tracking-normal"
          />
          <Button type="submit" className="h-12 shrink-0 px-5" isLoading={find.isPending} disabled={code.length !== CODE_LENGTH}>
            Claim
          </Button>
        </div>
        {find.isError ? (
          <motion.p
            id="offer-code-note"
            role="alert"
            initial={reduce ? false : { opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-caption font-semibold text-destructive"
          >
            {find.error instanceof ApiError ? find.error.reason : MESSAGES.errors.generic}
          </motion.p>
        ) : (
          <p id="offer-code-note" className="text-small text-text-secondary">
            It is the PIN on the customer’s phone: Rewards, then Prizes.
          </p>
        )}
      </form>
      <TakeOfferDialog offer={found} onClose={() => setFound(null)} onTaken={() => setCode('')} />
    </Card>
  )
}
