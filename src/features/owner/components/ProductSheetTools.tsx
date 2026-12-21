import { useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { FileSpreadsheet, FileText, Upload } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { apiClient } from '@/services/apiClient'
import { ApiError } from '@/types/api'
import { MESSAGES } from '@/constants/messages'
import { toast } from '@/utils/toast'
import { productKeys } from '../hooks/useProducts'

interface Change {
  field: string
  from: string
  to: string
}
interface ImportResult {
  applied: boolean
  updates: { row: number; id: string; name: string; changes: Change[] }[]
  creates: { row: number; name: string; price: string; category: string }[]
  errors: { row: number; message: string }[]
  unchanged: number
}

function save(url: string, filename: string) {
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.rel = 'noopener'
  document.body.appendChild(a)
  a.click()
  a.remove()
}

/**
 * Download the menu as Excel or a PDF menu card, and upload the Excel back.
 * The upload first shows every change; nothing is saved until "Apply".
 */
export function ProductSheetTools() {
  const qc = useQueryClient()
  const inputRef = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [result, setResult] = useState<ImportResult | null>(null)

  const exportMut = useMutation({
    mutationFn: (format: 'xlsx' | 'pdf') =>
      apiClient.post<{ url: string; filename: string }>('business/products/export', { format }),
    onSuccess: ({ url, filename }) => {
      save(url, filename)
      toast.success('Downloading', filename)
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : MESSAGES.errors.generic),
  })

  const importMut = useMutation({
    mutationFn: (v: { file: File; apply: boolean }) => {
      const form = new FormData()
      form.append('file', v.file)
      form.append('apply', v.apply ? '1' : '0')
      return apiClient.post<ImportResult>('business/products/import', form)
    },
    onSuccess: (res) => {
      if (res.applied) {
        void qc.invalidateQueries({ queryKey: productKeys.products })
        void qc.invalidateQueries({ queryKey: productKeys.categories })
        toast.success('Menu updated', `${res.updates.length} changed · ${res.creates.length} added`)
        close()
        return
      }
      setResult(res)
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : MESSAGES.errors.generic),
  })

  function pick(f: File | undefined) {
    if (!f) return
    setFile(f)
    setResult(null)
    importMut.mutate({ file: f, apply: false })
  }

  function close() {
    setFile(null)
    setResult(null)
    if (inputRef.current) inputRef.current.value = ''
  }

  const total = result ? result.updates.length + result.creates.length : 0

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        leftIcon={<FileSpreadsheet className="size-4" />}
        isLoading={exportMut.isPending && exportMut.variables === 'xlsx'}
        onClick={() => exportMut.mutate('xlsx')}
      >
        Download Excel
      </Button>
      <Button
        variant="outline"
        size="sm"
        leftIcon={<Upload className="size-4" />}
        isLoading={importMut.isPending && !result}
        onClick={() => inputRef.current?.click()}
      >
        Upload Excel
      </Button>
      <Button
        variant="outline"
        size="sm"
        leftIcon={<FileText className="size-4" />}
        isLoading={exportMut.isPending && exportMut.variables === 'pdf'}
        onClick={() => exportMut.mutate('pdf')}
      >
        Menu PDF
      </Button>
      <input
        ref={inputRef}
        type="file"
        accept=".xlsx,.csv"
        className="hidden"
        onChange={(e) => pick(e.target.files?.[0])}
      />

      <Dialog open={result !== null} onOpenChange={(o) => !o && close()}>
        <DialogContent className="max-h-[92dvh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Check the changes</DialogTitle>
            <DialogDescription>
              Nothing is saved yet.{' '}
              {result?.unchanged ? `${result.unchanged} products are the same.` : ''}
            </DialogDescription>
          </DialogHeader>

          {result && (
            <div className="space-y-4 text-sm">
              {result.errors.length > 0 && (
                <div className="rounded-xl border border-danger/40 bg-danger/5 p-3">
                  <p className="font-semibold text-danger">
                    Fix {result.errors.length} {result.errors.length === 1 ? 'row' : 'rows'} in the
                    file first
                  </p>
                  <ul className="mt-1.5 space-y-1 text-text-secondary">
                    {result.errors.map((e) => (
                      <li key={e.row}>
                        <span className="font-mono text-xs text-text-muted">Row {e.row}</span>{' '}
                        {e.message}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {result.updates.length > 0 && (
                <div>
                  <p className="mb-1.5 font-semibold">Will change ({result.updates.length})</p>
                  <ul className="divide-y divide-border rounded-xl border border-border">
                    {result.updates.map((u) => (
                      <li key={u.id} className="px-3 py-2">
                        <p className="font-medium">{u.name}</p>
                        {u.changes.map((c) => (
                          <p key={c.field} className="text-xs text-text-secondary">
                            {c.field}:{' '}
                            <span className="text-text-muted line-through">{c.from}</span> →{' '}
                            <span className="font-semibold text-success">{c.to}</span>
                          </p>
                        ))}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {result.creates.length > 0 && (
                <div>
                  <p className="mb-1.5 font-semibold">New products ({result.creates.length})</p>
                  <ul className="divide-y divide-border rounded-xl border border-border">
                    {result.creates.map((c) => (
                      <li key={c.row} className="flex items-center justify-between gap-2 px-3 py-2">
                        <span>
                          <span className="font-medium">{c.name}</span>
                          <span className="ml-1.5 text-xs text-text-muted">{c.category}</span>
                        </span>
                        <span className="font-semibold">{c.price}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {total === 0 && result.errors.length === 0 && (
                <p className="rounded-xl bg-surface-muted p-3 text-text-secondary">
                  Nothing to change — the file is the same as your menu.
                </p>
              )}
            </div>
          )}

          <DialogFooter className="flex-row gap-2">
            <Button variant="outline" className="flex-1" onClick={close}>
              Cancel
            </Button>
            <Button
              className="flex-1"
              disabled={!result || total === 0 || result.errors.length > 0}
              isLoading={importMut.isPending}
              onClick={() => file && importMut.mutate({ file, apply: true })}
            >
              Apply {total > 0 ? total : ''} {total === 1 ? 'change' : 'changes'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
