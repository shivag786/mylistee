import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { MESSAGES } from '@/constants/messages'
import { growKeys } from '@/features/owner/hooks/useGrow'
import { ownerKeys } from '@/features/owner/hooks/useOwner'
import { ApiError } from '@/types/api'
import { toast } from '@/utils/toast'
import { ownerGameService } from './gameService'
import type { AnyGame, GameKey, GameSetup } from './types'

const key = (game: AnyGame) => [...growKeys.games, game] as const

/** One game's page: state, prizes and winners. */
export function useOwnerGame(game: AnyGame, page: number) {
  return useQuery({
    queryKey: [...key(game), page],
    queryFn: () => ownerGameService.get(game, page),
    // Turning the page of winners keeps the rest still, but another game is another page.
    placeholderData: (old, query) =>
      query?.queryKey[2] === game ? keepPreviousData(old) : undefined,
  })
}

export function useOwnerGameActions(game: GameKey) {
  const qc = useQueryClient()
  const done = () => {
    void qc.invalidateQueries({ queryKey: ownerKeys.dashboard })
    return qc.invalidateQueries({ queryKey: key(game) })
  }
  const onError = (err: Error) =>
    toast.error(err instanceof ApiError ? err.reason : MESSAGES.errors.generic)
  return {
    start: useMutation({
      mutationFn: (setup: GameSetup) => ownerGameService.start(game, setup),
      onSuccess: done,
      onError,
    }),
    stop: useMutation({ mutationFn: () => ownerGameService.stop(game), onSuccess: done, onError }),
  }
}
