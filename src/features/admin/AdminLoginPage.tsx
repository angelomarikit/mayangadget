import { useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../auth/AuthProvider'
import { paths } from '../../lib/paths'

export function AdminLoginPage() {
  const auth = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const returnTo = (location.state as { from?: string } | null)?.from ?? paths.admin

  if (!auth.configured) {
    return <Navigate to={paths.admin} replace />
  }

  if (!auth.loading && auth.session && auth.isAdmin) {
    return <Navigate to={returnTo} replace />
  }

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    const message = await auth.signIn(email, password)
    setBusy(false)
    if (message) {
      setError(message)
      return
    }
    navigate(returnTo, { replace: true })
  }

  return (
    <div className="grid min-h-screen place-items-center bg-canvas px-4">
      <form className="w-full max-w-md rounded-2xl border border-line bg-white p-8 shadow-sm" onSubmit={submit}>
        <img src="/brand/mayan-gadget-logo.png" alt="" className="mx-auto h-20 w-20 object-contain" />
        <h1 className="mt-4 text-center text-2xl font-semibold">Admin sign in</h1>
        <p className="mt-2 text-center text-sm text-muted">Sign in with your Mayan Gadget admin email and password.</p>
        <label className="mt-6 block text-sm">Email
          <input required type="email" autoComplete="email" className="mt-1 h-11 w-full rounded-md border border-line px-3" value={email} onChange={(event) => setEmail(event.target.value)} />
        </label>
        <label className="mt-3 block text-sm">Password
          <input required type="password" autoComplete="current-password" className="mt-1 h-11 w-full rounded-md border border-line px-3" value={password} onChange={(event) => setPassword(event.target.value)} />
        </label>
        {error ? <p className="mt-3 text-sm text-accent">{error}</p> : null}
        <button type="submit" disabled={busy} className="mt-5 h-11 w-full rounded-md bg-brand text-sm font-semibold text-white hover:bg-brand-dark disabled:bg-line">
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
        <p className="mt-4 text-center text-xs text-muted">
          <a href={paths.home} className="text-brand hover:text-brand-dark">Back to the store</a>
        </p>
      </form>
    </div>
  )
}