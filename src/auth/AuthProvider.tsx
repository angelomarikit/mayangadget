import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { cancelPendingPersist, fetchIsAdmin } from '../lib/supabase/storeState'
import { isSupabaseConfigured, supabase } from '../lib/supabase/client'

interface AuthContextValue {
  configured: boolean
  loading: boolean
  session: Session | null
  user: User | null
  isAdmin: boolean
  signIn: (email: string, password: string) => Promise<string | null>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const configured = isSupabaseConfigured()
  const [loading, setLoading] = useState(configured)
  const [session, setSession] = useState<Session | null>(null)
  const [isAdmin, setIsAdmin] = useState(!configured)

  useEffect(() => {
    const db = supabase()
    if (!db) {
      setLoading(false)
      setIsAdmin(true)
      return
    }
    let active = true
    db.auth.getSession().then(async ({ data }) => {
      if (!active) return
      setSession(data.session)
      setIsAdmin(data.session?.user ? (await fetchIsAdmin(data.session.user.id)) === true : false)
      setLoading(false)
    })
    const { data: listener } = db.auth.onAuthStateChange(async (_event, next) => {
      setSession(next)
      setIsAdmin(next?.user ? (await fetchIsAdmin(next.user.id)) === true : false)
      setLoading(false)
    })
    return () => {
      active = false
      listener.subscription.unsubscribe()
    }
  }, [configured])

  const value = useMemo<AuthContextValue>(() => ({
    configured,
    loading,
    session,
    user: session?.user ?? null,
    isAdmin,
    signIn: async (email, password) => {
      const db = supabase()
      if (!db) return 'Admin sign-in is not available on this site yet. Please try again later.'
      const { data, error } = await db.auth.signInWithPassword({ email: email.trim(), password })
      if (error) return error.message
      if (data.session) {
        await db.auth.setSession({
          access_token: data.session.access_token,
          refresh_token: data.session.refresh_token,
        })
      }
      const userId = data.user?.id
      if (!userId) {
        await db.auth.signOut()
        return 'We could not finish signing you in. Please try again.'
      }
      const admin = await fetchIsAdmin(userId)
      if (admin === 'error') {
        await db.auth.signOut()
        return 'We could not verify your admin access right now. Please try again in a moment or contact the store owner.'
      }
      if (!admin) {
        await db.auth.signOut()
        return 'This email is not set up for admin access. Use your store owner account or ask to be added as an admin.'
      }
      return null
    },
    signOut: async () => {
      cancelPendingPersist()
      sessionStorage.removeItem('mayan-gadget-v5')
      const db = supabase()
      if (db) await db.auth.signOut()
    },
  }), [configured, isAdmin, loading, session])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used inside AuthProvider')
  return value
}