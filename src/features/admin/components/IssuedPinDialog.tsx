import { Copy } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { toast } from '@/utils/toast'

export interface IssuedPin {
  name: string
  phone: string
  pin: string
}

/**
 * The new PIN, shown once. Closing this is the last chance to read it -- the
 * server keeps only a hash, so there is no "show it again".
 */
export function IssuedPinDialog({
  issued,
  onClose,
}: {
  issued: IssuedPin | null
  onClose: () => void
}) {
  async function copy() {
    if (!issued) return
    try {
      await navigator.clipboard.writeText(issued.pin)
      toast.success('PIN copied')
    } catch {
      toast.error('Could not copy -- read it out instead.')
    }
  }

  return (
    <Dialog open={issued !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>New PIN for {issued?.name}</DialogTitle>
          <DialogDescription>
            Read this to them at {issued?.phone}. It will not be shown again. Ask them to
            change it from their profile once they are in.
          </DialogDescription>
        </DialogHeader>

        <p className="rounded-xl bg-surface-muted py-4 text-center font-mono text-3xl font-bold tracking-[0.3em] text-foreground">
          {issued?.pin}
        </p>

        <div className="flex gap-2">
          <Button variant="outline" fullWidth leftIcon={<Copy className="size-4" />} onClick={() => void copy()}>
            Copy
          </Button>
          <Button fullWidth onClick={onClose}>
            Done
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
