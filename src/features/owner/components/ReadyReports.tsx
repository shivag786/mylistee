import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { ChevronDown, FileSpreadsheet, FileText, FolderDown } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { apiClient } from '@/services/apiClient'
import { ApiError } from '@/types/api'
import { MESSAGES } from '@/constants/messages'
import { toast } from '@/utils/toast'
import { cn } from '@/utils/cn'

/** Same keys as the server's ReportPackService::KINDS. */
const READY_REPORTS = [
  { key: 'items', icon: '🍽️', name: 'Item-wise sales', hint: 'What sold, how many, how much' },
  { key: 'categories', icon: '🗂️', name: 'Category-wise', hint: 'Sales by menu section' },
  { key: 'payments', icon: '💳', name: 'Payment-wise', hint: 'Cash, UPI, card, khata each day' },
  { key: 'gst', icon: '🧾', name: 'GST summary', hint: 'Rate-wise tax, every GST bill' },
  {
    key: 'discounts',
    icon: '✂️',
    name: 'Discounts & cancels',
    hint: 'Who gave, who cancelled, why',
  },
  { key: 'staff', icon: '🧑‍🍳', name: 'Staff-wise', hint: 'Bills and sales per person' },
  { key: 'tables', icon: '🪑', name: 'Table-wise', hint: 'Sales and average bill per table' },
  { key: 'khata', icon: '📒', name: 'Khata ageing', hint: 'Who owes, since how many days' },
  { key: 'stock', icon: '📦', name: 'Raw stock', hint: 'Bought, used, wasted, closing value' },
  { key: 'coupons', icon: '🎟️', name: 'Coupons used', hint: 'Codes, discount, bill sales' },
  { key: 'cakes', icon: '🎂', name: 'Custom cakes', hint: 'Advance got, balance to get' },
  { key: 'customers', icon: '👥', name: 'Customers', hint: 'WhatsApp-OK customers added' },
  { key: 'dayclose', icon: '🔒', name: 'Cash day close', hint: 'Expected vs counted, short/extra' },
] as const

type Format = 'xlsx' | 'pdf'

/** Ready reports for the dates picked above, as Excel or PDF. */
export function ReadyReports({ from, to, startOpen = false }: { from: string; to: string; startOpen?: boolean }) {
  const [open, setOpen] = useState(startOpen)
  const make = useMutation({
    mutationFn: (v: { report: string; format: Format }) =>
      apiClient.post<{ url: string; filename: string }>('business/reports/pack', {
        ...v,
        from,
        to,
      }),
    onSuccess: ({ url, filename }) => {
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      a.rel = 'noopener'
      document.body.appendChild(a)
      a.click()
      a.remove()
      toast.success('Downloading', filename)
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : MESSAGES.errors.generic),
  })
  const busy = (report: string, format: Format) =>
    make.isPending && make.variables?.report === report && make.variables.format === format

  return (
    <Card padding="none" className="overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left"
      >
        <span className="flex items-center gap-2">
          <FolderDown className="size-5 text-primary" aria-hidden />
          <span>
            <span className="block font-semibold">Ready reports ({READY_REPORTS.length})</span>
            <span className="block text-small text-text-muted">
              Item-wise, GST, staff, khata, stock and more — Excel or PDF for these dates
            </span>
          </span>
        </span>
        <ChevronDown
          className={cn('size-5 transition-transform', open && 'rotate-180')}
          aria-hidden
        />
      </button>
      {open && (
        <div className="grid gap-2 border-t border-border p-3 sm:grid-cols-2 xl:grid-cols-3">
          {READY_REPORTS.map((r) => (
            <div
              key={r.key}
              className="flex items-center gap-3 rounded-xl border border-border px-3 py-2"
            >
              <span className="text-xl" aria-hidden>
                {r.icon}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-caption font-semibold">{r.name}</span>
                <span className="block truncate text-small text-text-muted">{r.hint}</span>
              </span>
              {(['xlsx', 'pdf'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  disabled={make.isPending}
                  onClick={() => make.mutate({ report: r.key, format: f })}
                  aria-label={`${r.name} ${f === 'xlsx' ? 'Excel' : 'PDF'}`}
                  title={f === 'xlsx' ? 'Excel' : 'PDF'}
                  className={cn(
                    'grid size-9 shrink-0 place-items-center rounded-lg border border-border hover:bg-surface-muted disabled:opacity-50',
                    f === 'xlsx' ? 'text-success' : 'text-danger',
                    busy(r.key, f) && 'animate-pulse',
                  )}
                >
                  {f === 'xlsx' ? (
                    <FileSpreadsheet className="size-4" />
                  ) : (
                    <FileText className="size-4" />
                  )}
                </button>
              ))}
            </div>
          ))}
        </div>
      )}
    </Card>
  )
}
