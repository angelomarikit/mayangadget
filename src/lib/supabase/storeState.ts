import { fetchDemoState } from './fetchDemoState'
import { describeSupabaseError } from './errors'
import { persistCatalogState, persistDemoState, pushPlacedOrder } from './persistDemoState'
import { supabase } from './client'

export { fetchDemoState, persistCatalogState, persistDemoState, pushPlacedOrder, describeSupabaseError }

export async function loadStoreStateFromSupabase(admin: boolean) {
  return fetchDemoState(admin)
}

let persistQueue: Promise<void> = Promise.resolve()

function enqueuePersist(task: () => Promise<void>): Promise<void> {
  persistQueue = persistQueue.then(task, task)
  return persistQueue
}

/** Drop queued sync work after logout so stale jobs do not hit the API without a session. */
export function cancelPendingPersist() {
  persistQueue = Promise.resolve()
}

async function requireAdminSession() {
  const db = supabase()
  if (!db) return false
  const { data, error: sessionError } = await db.auth.getSession()
  if (sessionError) throw sessionError
  return Boolean(data.session)
}

export async function saveStoreStateToSupabase(state: Parameters<typeof persistDemoState>[0]) {
  return enqueuePersist(async () => {
    if (!(await requireAdminSession())) return
    await persistDemoState(state)
  })
}

export async function saveCatalogToSupabase(state: Parameters<typeof persistCatalogState>[0]) {
  return enqueuePersist(async () => {
    if (!(await requireAdminSession())) return
    await persistCatalogState(state)
  })
}

export async function fetchIsAdmin(userId: string): Promise<boolean | 'error'> {
  const db = supabase()
  if (!db) return false

  const { data: rpcData, error: rpcError } = await db.rpc('current_user_is_admin')
  if (!rpcError && typeof rpcData === 'boolean') return rpcData

  const { data, error } = await db.from('user_roles').select('role').eq('user_id', userId).maybeSingle()
  if (error) return 'error'
  return data?.role === 'admin'
}