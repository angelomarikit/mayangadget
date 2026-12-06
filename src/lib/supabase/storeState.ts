import { fetchDemoState } from './fetchDemoState'
import { persistDemoState, pushPlacedOrder } from './persistDemoState'
import { supabase } from './client'

export { fetchDemoState, persistDemoState, pushPlacedOrder }

export async function loadStoreStateFromSupabase(admin: boolean) {
  return fetchDemoState(admin)
}

export async function saveStoreStateToSupabase(state: Parameters<typeof persistDemoState>[0]) {
  return persistDemoState(state)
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