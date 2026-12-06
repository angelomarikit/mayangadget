import { fetchDemoState } from './fetchDemoState'
import { describeSupabaseError } from './errors'
import {
  persistAdminOpsState,
  persistCatalogState,
  persistContentState,
  persistDemoState,
  persistInventoryOpsState,
  persistSettingsState,
  persistSiteExtrasState,
  pushPlacedOrder,
  removeOrderFromSupabase,
} from './persistDemoState'
import { supabase } from './client'

export {
  fetchDemoState,
  persistCatalogState,
  persistContentState,
  persistDemoState,
  persistSettingsState,
  pushPlacedOrder,
  describeSupabaseError,
}

export async function loadStoreStateFromSupabase(admin: boolean) {
  return fetchDemoState(admin)
}

let persistQueue: Promise<void> = Promise.resolve()
let persistEpoch = 0

function enqueuePersist(epoch: number, task: () => Promise<void>): Promise<void> {
  persistQueue = persistQueue.then(async () => {
    if (epoch !== persistEpoch) return
    await task()
  })
  return persistQueue
}

/** Drop queued sync work after logout so stale jobs do not hit the API without a session. */
export function cancelPendingPersist() {
  persistEpoch += 1
  persistQueue = Promise.resolve()
}

async function requireAdminSession(): Promise<boolean> {
  const db = supabase()
  if (!db) return false
  const { data, error: sessionError } = await db.auth.getSession()
  if (sessionError) throw sessionError
  const session = data.session
  if (!session?.user) return false
  const { data: rpcData, error: adminError } = await db.rpc('current_user_is_admin')
  if (!adminError && rpcData === true) return true
  if (!adminError && rpcData === false) return false
  const admin = await fetchIsAdmin(session.user.id)
  if (admin === 'error') throw new Error('Could not verify admin access. Run supabase migrations that define current_user_is_admin and user_roles.')
  return admin
}

export async function saveStoreStateToSupabase(state: Parameters<typeof persistDemoState>[0]) {
  const epoch = persistEpoch
  return enqueuePersist(epoch, async () => {
    if (epoch !== persistEpoch) return
    if (!(await requireAdminSession())) return
    await persistDemoState(state)
  })
}

export async function saveCatalogToSupabase(state: Parameters<typeof persistCatalogState>[0]) {
  const epoch = persistEpoch
  return enqueuePersist(epoch, async () => {
    if (epoch !== persistEpoch) return
    if (!(await requireAdminSession())) return
    await persistCatalogState(state)
  })
}

export async function saveSettingsToSupabase(state: Parameters<typeof persistSettingsState>[0]) {
  const epoch = persistEpoch
  return enqueuePersist(epoch, async () => {
    if (epoch !== persistEpoch) return
    if (!(await requireAdminSession())) return
    await persistSettingsState(state)
  })
}

export async function saveContentToSupabase(state: Parameters<typeof persistContentState>[0]) {
  const epoch = persistEpoch
  return enqueuePersist(epoch, async () => {
    if (epoch !== persistEpoch) return
    if (!(await requireAdminSession())) return
    await persistContentState(state)
  })
}

export async function saveAdminOpsToSupabase(state: Parameters<typeof persistAdminOpsState>[0]) {
  const epoch = persistEpoch
  return enqueuePersist(epoch, async () => {
    if (epoch !== persistEpoch) return
    if (!(await requireAdminSession())) return
    await persistAdminOpsState(state)
  })
}

export async function deleteOrderFromSupabase(orderId: string, state: Parameters<typeof persistCatalogState>[0]) {
  const epoch = persistEpoch
  return enqueuePersist(epoch, async () => {
    if (epoch !== persistEpoch) return
    if (!(await requireAdminSession())) return
    await removeOrderFromSupabase(orderId)
    await persistCatalogState(state)
    await persistInventoryOpsState(state)
  })
}

export async function saveSiteExtrasToSupabase(state: Parameters<typeof persistSiteExtrasState>[0]) {
  const epoch = persistEpoch
  return enqueuePersist(epoch, async () => {
    if (epoch !== persistEpoch) return
    if (!(await requireAdminSession())) return
    await persistSiteExtrasState(state)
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