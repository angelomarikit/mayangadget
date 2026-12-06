export function describeSupabaseError(error: unknown): string {
  if (error instanceof Error && !('code' in error)) return error.message
  if (!error || typeof error !== 'object') return 'Unknown database error.'
  const row = error as { message?: string; code?: string; details?: string; hint?: string }
  const parts = [row.message, row.details, row.hint, row.code ? `(${row.code})` : ''].filter(Boolean)
  return parts.join(' — ') || 'Unknown database error.'
}