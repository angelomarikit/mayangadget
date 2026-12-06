import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from './AuthProvider'
import { paths } from '../lib/paths'

export function RequireAdmin({ children }: { children: React.ReactNode }) {
  const auth = useAuth()
  const location = useLocation()

  if (!auth.configured) return children

  if (auth.loading) {
    return (
      <div className="grid min-h-screen place-items-center bg-canvas text-sm text-muted">
        One moment…
      </div>
    )
  }

  if (!auth.session || !auth.isAdmin) {
    return <Navigate to={paths.adminLogin} replace state={{ from: location.pathname }} />
  }

  return children
}