/**
 * One-shot Supabase health check (anon reads). Uses .env in project root if present.
 * Usage: npm run verify:supabase
 */
import { readFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'

function loadEnv() {
  const path = resolve(process.cwd(), '.env')
  if (!existsSync(path)) return {}
  const out = {}
  for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const eq = trimmed.indexOf('=')
    if (eq < 0) continue
    const key = trimmed.slice(0, eq).trim()
    let val = trimmed.slice(eq + 1).trim()
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1)
    }
    out[key] = val
  }
  return out
}

const env = { ...loadEnv(), ...process.env }
const url = (env.VITE_SUPABASE_URL ?? '').trim().replace(/\/$/, '')
const key = (env.VITE_SUPABASE_ANON_KEY ?? '').trim()

if (!url || !key) {
  console.error('Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY.')
  console.error('Copy .env.example to .env and paste values from Supabase → Project Settings → API.')
  process.exit(1)
}

const headers = { apikey: key, Authorization: `Bearer ${key}` }
const tables = ['store_settings', 'collections', 'products', 'navigation_items']

let failed = 0
for (const table of tables) {
  const target =
    table === 'store_settings'
      ? `${url}/rest/v1/${table}?select=id&id=eq.default`
      : `${url}/rest/v1/${table}?select=id&limit=1`
  const res = await fetch(target, { headers })
  const body = await res.text()
  if (res.ok) {
    console.log(`OK  ${table} (${res.status})`)
  } else {
    failed += 1
    console.error(`FAIL ${table} (${res.status}) ${body.slice(0, 240)}`)
  }
}

const rpc = await fetch(`${url}/rest/v1/rpc/current_user_is_admin`, {
  method: 'POST',
  headers: { ...headers, 'Content-Type': 'application/json' },
  body: '{}',
})
const rpcBody = await rpc.text()
if (rpc.ok) {
  console.log(`OK  current_user_is_admin (${rpc.status}) — returns ${rpcBody} without login (expected false)`)
} else if (rpc.status === 404) {
  failed += 1
  console.error('FAIL current_user_is_admin missing — run supabase/repair_api_403.sql in SQL Editor')
} else {
  failed += 1
  console.error(`FAIL current_user_is_admin (${rpc.status}) ${rpcBody.slice(0, 240)}`)
}

if (failed) {
  console.error(`\n${failed} check(s) failed. Run supabase/repair_api_403.sql on project ${new URL(url).hostname.split('.')[0]}.`)
  process.exit(1)
}

console.log('\nSupabase API reads look good. Deploy the latest app to Vercel so sync fixes go live.')