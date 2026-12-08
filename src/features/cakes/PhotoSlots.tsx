import { useCallback, useEffect, useRef, useState } from 'react'
import Cropper, { type Area } from 'react-easy-crop'
import { ImagePlus, Loader2, X, ZoomIn } from 'lucide-react'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { getCroppedImageFile } from '@/utils/cropImage'
import { toast } from '@/utils/toast'

/**
 * Photo slots with crop + compress before upload: every photo is cropped to the
 * frame and saved as a ~1280 px JPEG (a few hundred KB instead of a 5 MB phone
 * photo), so it uploads fast and loads fast. The server then makes a WebP and a
 * small thumbnail for lists.
 */
export function PhotoSlots({
  files,
  onChange,
  max = 3,
  aspect = 1,
  label = 'Add photo',
  maxDimension = 1280,
}: {
  files: File[]
  onChange: (files: File[]) => void
  max?: number
  aspect?: number
  label?: string
  maxDimension?: number
}) {
  const input = useRef<HTMLInputElement>(null)
  const [src, setSrc] = useState<string | null>(null)
  const [crop, setCrop] = useState({ x: 0, y: 0 })
  const [zoom, setZoom] = useState(1)
  const [area, setArea] = useState<Area | null>(null)
  const [busy, setBusy] = useState(false)
  const [previews, setPreviews] = useState<string[]>([])

  useEffect(() => {
    const urls = files.map((f) => URL.createObjectURL(f))
    setPreviews(urls)
    return () => urls.forEach((u) => URL.revokeObjectURL(u))
  }, [files])

  const onComplete = useCallback((_: Area, px: Area) => setArea(px), [])

  function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    if (!f.type.startsWith('image/')) {
      toast.error('Please pick a photo.')
      return
    }
    setSrc(URL.createObjectURL(f))
    setCrop({ x: 0, y: 0 })
    setZoom(1)
  }

  function close() {
    if (src) URL.revokeObjectURL(src)
    setSrc(null)
    setArea(null)
  }

  async function save() {
    if (!src || !area) return
    setBusy(true)
    try {
      const file = await getCroppedImageFile(src, area, `cake-${Date.now()}.jpg`, 'image/jpeg', '#ffffff', { maxDimension, quality: 0.82 })
      onChange([...files, file].slice(0, max))
      close()
    } catch {
      toast.error('Could not use this photo. Please try another.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <div className="flex flex-wrap gap-2.5">
        {previews.map((u, i) => (
          <div key={u} className="relative size-24 overflow-hidden rounded-2xl ring-1 ring-black/10">
            <img src={u} alt={`Photo ${i + 1}`} className="size-full object-cover" />
            <span className="absolute bottom-1 left-1 rounded-full bg-black/55 px-1.5 text-[10px] font-semibold text-white">
              {Math.max(1, Math.round(files[i].size / 1024))} KB
            </span>
            <button
              type="button"
              aria-label={`Remove photo ${i + 1}`}
              onClick={() => onChange(files.filter((_, n) => n !== i))}
              className="absolute right-1 top-1 grid size-7 place-items-center rounded-full bg-black/60 text-white"
            >
              <X className="size-4" />
            </button>
          </div>
        ))}
        {files.length < max && (
          <button
            type="button"
            onClick={() => input.current?.click()}
            className="flex size-24 flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-pink-300 bg-pink-50/60 text-caption font-semibold text-pink-800 hover:bg-pink-50"
          >
            <ImagePlus className="size-6" />
            {label}
          </button>
        )}
      </div>
      <input ref={input} type="file" accept="image/*" className="hidden" onChange={pick} />

      <Dialog open={!!src} onOpenChange={(o) => !o && close()}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Crop the photo</DialogTitle>
          </DialogHeader>
          <div className="relative h-80 overflow-hidden rounded-xl bg-black">
            {src && (
              <Cropper
                image={src}
                crop={crop}
                zoom={zoom}
                minZoom={0.6}
                aspect={aspect}
                onCropChange={setCrop}
                onZoomChange={setZoom}
                onCropComplete={onComplete}
                restrictPosition={false}
              />
            )}
          </div>
          <label className="flex items-center gap-3 text-caption text-text-secondary">
            <ZoomIn className="size-4" />
            <input type="range" min={0.6} max={3} step={0.05} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} className="flex-1 accent-pink-600" />
          </label>
          <DialogFooter>
            <Button variant="outline" onClick={close}>Cancel</Button>
            <Button onClick={save} disabled={busy || !area}>
              {busy && <Loader2 className="mr-1.5 size-4 animate-spin" />}Use photo
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
