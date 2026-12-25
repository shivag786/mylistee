import { useMemo } from 'react'
import { SpinnerWheel } from '@/features/spinner/components/SpinnerWheel'
import { boxSlices } from '@/features/spinner/wheel'
import { cn } from '@/utils/cn'
import { GAME_PICTURE } from '../gameLooks'
import type { AnyGame } from '../types'

/** The picture of a game: the real wheel for the spin, the tower for the rest. */
export function GamePicture({ game, className }: { game: AnyGame; className?: string }) {
  const slices = useMemo(boxSlices, [])
  if (game === 'spin')
    return (
      <span className={cn('grid place-items-center', className)} aria-hidden>
        <SpinnerWheel slices={slices} label="gifts and extra spins" className="w-[88%]" />
      </span>
    )
  return (
    <img
      src={GAME_PICTURE[game]}
      alt=""
      loading="lazy"
      width={240}
      height={240}
      className={cn('object-contain', className)}
    />
  )
}
