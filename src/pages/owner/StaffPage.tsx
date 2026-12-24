import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Copy, Pencil, Plus, Smartphone, Trash2, UserRound, Users } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Spinner } from '@/components/feedback/Spinner'
import { ErrorState } from '@/components/feedback/ErrorState'
import { EmptyState } from '@/components/feedback/EmptyState'
import { ConfirmationDialog } from '@/components/feedback/ConfirmationDialog'
import { StaffCodeCard } from '@/features/owner/dashboard/StaffCodeCard'
import { usePageTitle } from '@/hooks/usePageTitle'
import { apiClient } from '@/services/apiClient'
import { ApiError } from '@/types/api'
import { MESSAGES } from '@/constants/messages'
import { toast } from '@/utils/toast'
import { formatRelative } from '@/utils/format'
import { cn } from '@/utils/cn'

interface StaffMember {
  id: string
  name: string
  phone: string
  role: string
  roleName: string
  permissions: string[]
  maxDiscountPercent: number | null
  shiftStart: string | null
  shiftEnd: string | null
  monthlySalary: number | null
  active: boolean
  lastLoginAt: string | null
}

interface StaffData {
  shopCode: string | null
  staff: StaffMember[]
  roles: { id: string; name: string; permissions: string[]; maxDiscount: number | null }[]
  permissions: { id: string; name: string; description: string }[]
}

const KEY = ['owner', 'staff'] as const
const fail = (err: unknown) => toast.error(err instanceof ApiError ? err.message : MESSAGES.errors.generic)

/**
 * The shop's staff: add a waiter, cashier, manager or chef with their own PIN.
 * They sign in with their mobile and PIN — in the Listee Business app with the
 * shop code, on the web with the code of the day — and see only what is ticked here.
 */
export function StaffPage() {
  usePageTitle('Staff')
  const qc = useQueryClient()
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: KEY, queryFn: () => apiClient.get<StaffData>('business/staff') })
  const [editing, setEditing] = useState<StaffMember | 'new' | null>(null)
  const [removing, setRemoving] = useState<StaffMember | null>(null)
  const remove = useMutation({
    mutationFn: (id: string) => apiClient.delete(`business/staff/${id}`),
    onSuccess: () => {
      toast.success('Removed and signed out')
      setRemoving(null)
      void qc.invalidateQueries({ queryKey: KEY })
    },
    onError: fail,
  })

  if (isLoading) {
    return (
      <div className="flex min-h-[40dvh] items-center justify-center">
        <Spinner size={32} label="Loading staff" />
      </div>
    )
  }
  if (isError || !data) return <ErrorState onRetry={() => void refetch()} />

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-title font-bold text-foreground">Staff</h1>
          <p className="text-caption text-text-secondary">Waiters, cashiers and the kitchen sign in with their own PIN and see only what you allow.</p>
        </div>
        <Button size="md" leftIcon={<Plus className="size-4" />} onClick={() => setEditing('new')}>
          Add staff
        </Button>
      </header>

      {data.shopCode && (
        <Card padding="md" className="flex flex-wrap items-center gap-3">
          <Smartphone className="size-5 text-primary" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="text-caption text-text-secondary">In the app: shop code (Listee Business app → Staff sign in)</p>
            <p className="font-mono text-title font-extrabold tracking-widest text-foreground">{data.shopCode}</p>
          </div>
          <Button
            size="sm"
            variant="outline"
            leftIcon={<Copy className="size-4" />}
            onClick={() => void navigator.clipboard?.writeText(data.shopCode ?? '').then(() => toast.success('Shop code copied'))}
          >
            Copy
          </Button>
        </Card>
      )}

      <StaffCodeCard />

      {data.staff.length === 0 ? (
        <EmptyState
          icon={<Users className="size-7" />}
          title="No staff yet"
          description="Add your waiter, cashier or chef. Each one gets a PIN to sign in on the web or on their own phone."
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {data.staff.map((s) => (
            <Card key={s.id} padding="md" className={cn('flex flex-col gap-2', !s.active && 'opacity-60')}>
              <div className="flex items-start gap-3">
                <span className="grid size-11 shrink-0 place-items-center rounded-full bg-primary-soft text-primary">
                  <UserRound className="size-5" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-body font-bold text-foreground">{s.name}</p>
                  <p className="text-caption text-text-secondary">{s.phone}</p>
                </div>
                <Badge tone={s.active ? 'primary' : 'neutral'}>{s.active ? s.roleName : 'Paused'}</Badge>
              </div>
              <p className="text-small text-text-secondary">
                {s.permissions.length
                  ? s.permissions.map((p) => data.permissions.find((x) => x.id === p)?.name ?? p).join(' · ')
                  : 'Attendance only'}
              </p>
              <p className="text-small text-text-muted">{s.lastLoginAt ? `Last signed in ${formatRelative(s.lastLoginAt)}` : 'Not signed in yet'}</p>
              <div className="mt-auto flex gap-2 pt-1">
                <Button size="sm" variant="outline" leftIcon={<Pencil className="size-4" />} onClick={() => setEditing(s)}>
                  Edit
                </Button>
                <Button size="sm" variant="ghost" leftIcon={<Trash2 className="size-4" />} onClick={() => setRemoving(s)}>
                  Remove
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {editing && <StaffDialog data={data} member={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
      <ConfirmationDialog
        open={removing !== null}
        onOpenChange={(o) => !o && setRemoving(null)}
        title={`Remove ${removing?.name ?? ''}?`}
        description="They are signed out at once and can't sign in again. Their past bills and attendance stay."
        confirmLabel="Remove"
        destructive
        isLoading={remove.isPending}
        onConfirm={() => removing && remove.mutate(removing.id)}
      />
    </div>
  )
}

function StaffDialog({ data, member, onClose }: { data: StaffData; member: StaffMember | null; onClose: () => void }) {
  const qc = useQueryClient()
  const [name, setName] = useState(member?.name ?? '')
  const [phone, setPhone] = useState(member?.phone ?? '')
  const [pin, setPin] = useState('')
  const [role, setRole] = useState(member?.role ?? 'waiter')
  const [perms, setPerms] = useState<string[]>(member?.permissions ?? data.roles.find((r) => r.id === 'waiter')?.permissions ?? [])
  const [maxDiscount, setMaxDiscount] = useState(member?.maxDiscountPercent != null ? String(member.maxDiscountPercent) : '')
  const [active, setActive] = useState(member?.active ?? true)

  // A new person's ticks follow the role picked; an existing one keeps theirs.
  useEffect(() => {
    if (member) return
    const preset = data.roles.find((r) => r.id === role)
    setPerms(preset?.permissions ?? [])
    setMaxDiscount(preset?.maxDiscount != null ? String(preset.maxDiscount) : '')
  }, [role, member, data.roles])

  const save = useMutation({
    mutationFn: () => {
      const body = {
        name: name.trim(),
        phone,
        role,
        permissions: perms,
        maxDiscountPercent: maxDiscount === '' ? null : Number(maxDiscount),
        active,
        ...(pin ? { pin } : {}),
      }
      return member ? apiClient.put(`business/staff/${member.id}`, body) : apiClient.post('business/staff', body)
    },
    onSuccess: () => {
      toast.success(member ? 'Saved' : `${name.trim()} added. They sign in with their mobile and PIN.`)
      void qc.invalidateQueries({ queryKey: KEY })
      void qc.invalidateQueries({ queryKey: ['owner', 'staff-day-code'] })
      onClose()
    },
    onError: fail,
  })

  const phoneOk = /^[6-9]\d{9}$/.test(phone)
  const pinOk = member ? pin === '' || /^\d{4,6}$/.test(pin) : /^\d{4,6}$/.test(pin)
  const valid = name.trim().length > 1 && phoneOk && pinOk

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92dvh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{member ? `Edit ${member.name}` : 'Add staff'}</DialogTitle>
          <DialogDescription>They sign in with this mobile and the PIN: on the web with today’s code, in the app with the shop code.</DialogDescription>
        </DialogHeader>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="st-name">Name *</Label>
            <Input id="st-name" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="st-phone">Mobile *</Label>
            <Input id="st-phone" inputMode="numeric" value={phone} placeholder="10 digits" onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="st-pin">{member ? 'New PIN (leave empty to keep)' : 'PIN * (4–6 digits)'}</Label>
            <Input id="st-pin" inputMode="numeric" type="password" autoComplete="new-password" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="st-disc">Max discount %</Label>
            <Input id="st-disc" inputMode="decimal" value={maxDiscount} placeholder="No limit" onChange={(e) => setMaxDiscount(e.target.value.replace(/[^\d.]/g, ''))} />
          </div>
        </div>

        <fieldset className="space-y-1.5">
          <legend className="text-caption font-bold text-foreground">Role</legend>
          <div className="flex flex-wrap gap-1.5">
            {data.roles.map((r) => (
              <button
                key={r.id}
                type="button"
                aria-pressed={role === r.id}
                onClick={() => setRole(r.id)}
                className={cn('rounded-full border px-3 py-1.5 text-caption font-semibold', role === r.id ? 'border-primary bg-primary-soft text-primary' : 'border-border text-text-secondary')}
              >
                {r.name}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className="space-y-1">
          <legend className="text-caption font-bold text-foreground">What they can do</legend>
          {data.permissions.map((p) => (
            <label key={p.id} className="flex cursor-pointer items-start gap-2.5 rounded-lg p-1.5 hover:bg-surface-muted">
              <Checkbox
                className="mt-0.5"
                checked={perms.includes(p.id)}
                onCheckedChange={(on) => setPerms((list) => (on ? [...new Set([...list, p.id])] : list.filter((x) => x !== p.id)))}
              />
              <span>
                <span className="block text-caption font-semibold text-foreground">{p.name}</span>
                <span className="block text-small text-text-secondary">{p.description}</span>
              </span>
            </label>
          ))}
        </fieldset>

        {member && (
          <label className="flex items-center justify-between gap-3 rounded-xl border border-border p-3">
            <span className="text-caption font-semibold">Can sign in</span>
            <Switch checked={active} onCheckedChange={setActive} />
          </label>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => save.mutate()} disabled={!valid} isLoading={save.isPending}>
            {member ? 'Save' : 'Add staff'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
