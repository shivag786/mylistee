import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { LogOut, Heart, Store, Bell, FileText, ShieldCheck, RotateCcw, CakeSlice, CalendarCheck } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Avatar } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { ConfirmationDialog } from '@/components/feedback/ConfirmationDialog'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { ChangePinCard } from '@/features/auth/components/ChangePinCard'
import { ROUTES } from '@/constants/routes'
import { PushToggle } from '@/features/notifications/components/PushToggle'
import { toast } from '@/utils/toast'
import { CustomerDetails } from '@/features/profile/CustomerDetails'
import { DeleteAccountCard } from '@/features/auth/components/DeleteAccountCard'

const ROLE_LABELS: Record<string, string> = {
  customer: 'Customer',
  business_owner: 'Business Owner',
  staff: 'Shop staff',
  admin: 'Admin',
}

export function ProfilePage() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [signingOut, setSigningOut] = useState(false)

  // Guarded by <RequireAuth>, so `user` is present in practice.
  if (!user) return null

  async function handleSignOut() {
    setSigningOut(true)
    try {
      await signOut()
      toast.success('Signed out')
      navigate(ROUTES.home, { replace: true })
    } finally {
      setSigningOut(false)
    }
  }

  return (
    <div className="space-y-4">
      <h1 className="text-title font-bold text-foreground">Profile</h1>
      <Card className="flex items-center gap-4">
        <Avatar name={user.name} src={user.photoUrl} size="lg" />
        <div className="min-w-0 space-y-1">
          <p className="truncate text-body-lg font-semibold text-foreground">{user.name}</p>
          {/* A customer who signed up by mobile has no email; show the number. */}
          <p className="truncate text-caption text-text-secondary">{user.email || user.phone}</p>
          {user.role !== 'customer' && (
            <Badge tone="secondary">{ROLE_LABELS[user.role] ?? user.role}</Badge>
          )}
        </div>
      </Card>

      {/* Mobile, birthday, gender, anniversary — and the people they celebrate. */}
      <CustomerDetails />

      {/* Push on/off for this phone — reward wins, order updates, shop offers. */}
      <Card padding="none">
        <PushToggle title="Notifications" hint="Order updates, rewards and offers — even when Listee is closed." />
      </Card>

      <Card padding="none">
        <ProfileRow
          icon={<Heart className="size-5" />}
          label="Favorite businesses"
          onClick={() => navigate(ROUTES.favorites)}
        />
        <ProfileRow icon={<CakeSlice className="size-5" />} label="My cake orders" onClick={() => navigate(ROUTES.cakeOrders)} />
        <ProfileRow icon={<CalendarCheck className="size-5" />} label="My table bookings" onClick={() => navigate(ROUTES.bookings)} />
        <ProfileRow icon={<Store className="size-5" />} label="Visit history" />
        <ProfileRow
          icon={<Bell className="size-5" />}
          label="All alerts"
          onClick={() => navigate(ROUTES.notifications)}
        />
      </Card>

      {/* Only for an account that signs in with a PIN -- a Google-only
          customer has none to change. */}
      {user.hasPin && <ChangePinCard />}

      {/* Legal — reachable from the app, not only from a policy URL someone
          happens to have. */}
      <Card padding="none">
        <ProfileRow
          icon={<FileText className="size-5" />}
          label="Terms & Conditions"
          onClick={() => navigate(ROUTES.terms)}
        />
        <ProfileRow
          icon={<ShieldCheck className="size-5" />}
          label="Privacy Policy"
          onClick={() => navigate(ROUTES.privacy)}
        />
        <ProfileRow
          icon={<RotateCcw className="size-5" />}
          label="Refund & Cancellation Policy"
          onClick={() => navigate(ROUTES.refund)}
        />
      </Card>

      <Button
        variant="outline"
        fullWidth
        leftIcon={<LogOut className="size-5" />}
        onClick={() => setConfirmOpen(true)}
      >
        Sign out
      </Button>

      {user.role === 'customer' && <DeleteAccountCard />}

      <ConfirmationDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Sign out of Listee?"
        description="You'll need to sign in again to view your wallet and rewards."
        confirmLabel="Sign out"
        isLoading={signingOut}
        onConfirm={handleSignOut}
      />
    </div>
  )
}

function ProfileRow({
  icon,
  label,
  onClick,
}: {
  icon: React.ReactNode
  label: string
  onClick?: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 border-b border-border/60 px-5 py-4 text-left last:border-b-0 hover:bg-surface-muted"
    >
      <span className="text-text-secondary">{icon}</span>
      <span className="text-body text-foreground">{label}</span>
    </button>
  )
}
