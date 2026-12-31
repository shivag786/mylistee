import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { Bell, CheckCircle2, Play, Square, Trash2, Upload } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/feedback/Spinner'
import { ErrorState } from '@/components/feedback/ErrorState'
import { adminService } from '@/features/admin/services/adminService'
import { adminKeys } from '@/features/admin/hooks/useAdmin'
import type { OrderSoundState } from '@/features/admin/types'
import { MESSAGES } from '@/constants/messages'
import { ApiError } from '@/types/api'
import { cn } from '@/utils/cn'
import { toast } from '@/utils/toast'

/** The row for the admin's own file. */
const OWN = 'own'

/** One sound at a time; tapping the playing one stops it. */
function usePreview() {
  const audio = useRef<HTMLAudioElement | null>(null)
  const [playing, setPlaying] = useState<string | null>(null)

  useEffect(() => () => audio.current?.pause(), [])

  function toggle(key: string, url: string) {
    audio.current?.pause()
    if (playing === key) {
      setPlaying(null)
      return
    }
    const el = new Audio(url)
    audio.current = el
    el.onended = () => setPlaying((k) => (k === key ? null : k))
    setPlaying(key)
    el.play().catch(() => {
      // Stopped by the next tap, not a broken file.
      if (audio.current !== el) return
      setPlaying(null)
      toast.error('Could not play the sound.')
    })
  }

  return { playing, toggle }
}

/**
 * Admin → Settings: the sound every shop hears for a new order. Listen first;
 * nothing changes for the shops until "Use this" is tapped.
 */
export function OrderSoundPicker() {
  const qc = useQueryClient()
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: adminKeys.orderSounds, queryFn: () => adminService.orderSounds() })
  const { playing, toggle } = usePreview()
  const fileRef = useRef<HTMLInputElement>(null)

  const failed = (err: unknown) => toast.error(err instanceof ApiError ? err.message : MESSAGES.errors.generic)
  const applied = (state: OrderSoundState) => {
    qc.setQueryData(adminKeys.orderSounds, state)
    void qc.invalidateQueries({ queryKey: ['app', 'config'] })
  }
  const choose = useMutation({
    mutationFn: (key: string | null) => adminService.chooseOrderSound(key),
    onSuccess: (state) => {
      applied(state)
      toast.success(`${state.current.name} is on`, 'Every shop hears it from the next order.')
    },
    onError: failed,
  })
  const own = useMutation({
    mutationFn: async (file: File | null) => {
      await (file ? adminService.uploadOrderSound(file) : adminService.removeOrderSound())
      return adminService.orderSounds()
    },
    onSuccess: (state, file) => {
      applied(state)
      void qc.invalidateQueries({ queryKey: adminKeys.settings })
      toast.success(file ? 'Your sound is on' : 'Your sound is removed')
    },
    onError: failed,
  })
  const busy = choose.isPending || own.isPending

  if (isLoading || !data) {
    return (
      <Card elevation="soft" className="flex max-w-xl justify-center" padding="lg">
        {isError ? <ErrorState onRetry={() => void refetch()} /> : <Spinner size={24} label="Loading order sounds" />}
      </Card>
    )
  }

  const rows = [
    ...data.options.map((o) => ({ ...o, on: data.current.key === o.key })),
    ...(data.uploadedUrl
      ? [{ key: OWN, name: 'Your own sound', about: 'Plays while the shop has the app or web panel open. A closed app rings with the short ding.', url: data.uploadedUrl, on: data.current.key === null }]
      : []),
  ]

  return (
    <Card elevation="soft" className="max-w-xl space-y-4" padding="lg">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary-soft text-primary">
          <Bell className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-foreground">New order sound</p>
          <p className="text-caption text-text-secondary">
            Listen, then tap <b>Use this</b>. Every shop hears it in the web panel and the vendor app. Now on: <b className="text-foreground">{data.current.name}</b>
          </p>
        </div>
      </div>

      <ul className="space-y-2">
        {rows.map((row, i) => (
          <motion.li
            key={row.key}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.04 }}
            className={cn(
              'flex items-center gap-3 rounded-2xl border p-2.5 transition-colors',
              row.on ? 'border-primary bg-primary-soft' : 'border-border bg-surface',
            )}
          >
            <button
              type="button"
              onClick={() => toggle(row.key, row.url)}
              aria-label={playing === row.key ? `Stop ${row.name}` : `Play ${row.name}`}
              className="grid size-12 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground shadow-soft active:scale-95"
            >
              {playing === row.key ? <Square className="size-4 fill-current" aria-hidden /> : <Play className="size-5 fill-current" aria-hidden />}
            </button>
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2 text-body font-bold text-foreground">
                {row.name}
                {playing === row.key && <Bars />}
              </p>
              <p className="text-small text-text-secondary">{row.about}</p>
            </div>
            {row.on ? (
              <Badge tone="success" size="md" className="shrink-0">
                <CheckCircle2 className="size-3.5" aria-hidden /> In use
              </Badge>
            ) : (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="shrink-0"
                disabled={busy}
                isLoading={choose.isPending && choose.variables === (row.key === OWN ? null : row.key)}
                onClick={() => choose.mutate(row.key === OWN ? null : row.key)}
              >
                Use this
              </Button>
            )}
          </motion.li>
        ))}
      </ul>

      <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
        <input
          ref={fileRef}
          type="file"
          accept="audio/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = '' // the same file can be picked again
            if (file) own.mutate(file)
          }}
        />
        <Button type="button" size="sm" variant="ghost" leftIcon={<Upload className="size-4" />} disabled={busy} isLoading={own.isPending} onClick={() => fileRef.current?.click()}>
          {data.uploadedUrl ? 'Replace your own sound' : 'Upload your own sound'}
        </Button>
        {data.uploadedUrl && (
          <Button type="button" size="sm" variant="ghost" leftIcon={<Trash2 className="size-4 text-destructive" />} disabled={busy} onClick={() => own.mutate(null)}>
            Remove it
          </Button>
        )}
        <span className="text-small text-text-muted">MP3, WAV or OGG, up to 1 MB</span>
      </div>
    </Card>
  )
}

/** Small moving bars beside the sound that is playing. */
function Bars() {
  return (
    <span className="flex h-4 items-end gap-0.5" aria-hidden>
      {[0, 1, 2, 3].map((i) => (
        <motion.span
          key={i}
          className="h-full w-1 origin-bottom rounded-full bg-primary"
          animate={{ scaleY: [0.3, 1, 0.45, 0.8, 0.3] }}
          transition={{ duration: 0.8, repeat: Infinity, delay: i * 0.12 }}
        />
      ))}
    </span>
  )
}
