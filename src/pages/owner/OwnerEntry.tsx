import { Navigate } from 'react-router-dom'
import { Spinner } from '@/components/feedback/Spinner'
import { ErrorState } from '@/components/feedback/ErrorState'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { staffHome } from '@/features/owner/staffAccess'
import { useOwnerBusiness } from '@/features/owner/hooks/useOwner'

/**
 * Entry point for `/business`: routes an owner to registration (no business yet)
 * or straight to their dashboard, and staff to the first page they may use.
 */
export function OwnerEntry() {
  const { user } = useAuth()
  const { data: business, isLoading, isError, refetch } = useOwnerBusiness()

  if (isLoading) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background">
        <Spinner size={32} label="Loading" />
      </div>
    )
  }

  if (isError) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background p-6">
        <ErrorState variant="serverError" onRetry={() => void refetch()} />
      </div>
    )
  }

  if (user?.role === 'staff') return <Navigate to={staffHome(user)} replace />
  return <Navigate to={business ? ROUTES.owner.dashboard : ROUTES.owner.register} replace />
}
