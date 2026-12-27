import { Gift } from 'lucide-react'
import type { WonReward } from '@/features/businesses/publicTypes'
import { prizeWords } from '@/features/wallet/prizeSaving'
import { useTimeLeft } from '@/hooks/useTimeLeft'

/** The prize just won here, on the stage, with the time left to use it. */
export function WonStrip({ prize, onOver }: { prize: WonReward; onOver: () => void }) {
  const left = useTimeLeft(prize.expiresAt, onOver)
  const words = prizeWords(prize)
  return (
    <div className="flex w-full max-w-105 items-center gap-3 rounded-[14px] bg-front-cream px-3.5 py-2 text-left text-front-deep">
      <Gift className="size-7 shrink-0 fill-gold text-front-main" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="break-words text-caption font-bold leading-tight">
          {words}
          {words !== prize.title && `: ${prize.title}`}
        </p>
        {left && (
          <p role="timer" aria-live="off" className="text-caption tabular-nums">
            {left.over ? (
              'Time is over'
            ) : (
              <>
                Use it in <b className="font-bold">{left.text}</b>
              </>
            )}
          </p>
        )}
      </div>
    </div>
  )
}
