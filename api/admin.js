// Admin panel data endpoint: a Vercel serverless function (also served by
// the Vite dev server, see vite.config.js). It reads Supabase with the
// service-role key, which stays on the server.
//
// Env (Vercel → Settings → Environment Variables, and local .env):
//   SUPABASE_SERVICE_ROLE_KEY   required
//   SUPABASE_URL                optional, falls back to VITE_SUPABASE_URL

import { createClient } from '@supabase/supabase-js'

const PAGE = 1000

const env = (k) => process.env[k]

// ---------- http helpers ----------
function send(res, status, body, headers = {}) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json')
  res.setHeader('Cache-Control', 'no-store')
  for (const [k, v] of Object.entries(headers)) res.setHeader(k, v)
  res.end(JSON.stringify(body))
}

async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body
  if (typeof req.body === 'string') return req.body ? JSON.parse(req.body) : {}
  const chunks = []
  for await (const c of req) chunks.push(c)
  const raw = Buffer.concat(chunks).toString('utf8')
  return raw ? JSON.parse(raw) : {}
}

// ---------- supabase (service role) ----------
let client
function db() {
  const url = env('SUPABASE_URL') || env('VITE_SUPABASE_URL')
  const key = env('SUPABASE_SERVICE_ROLE_KEY')
  if (!url || !key) {
    const err = new Error('Server is missing SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_URL). Add it to the environment variables.')
    err.status = 500
    throw err
  }
  client ||= createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
  return client
}

async function fetchAll(build) {
  const rows = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await build().range(from, from + PAGE - 1)
    if (error) throw error
    rows.push(...(data || []))
    if (!data || data.length < PAGE) break
  }
  return rows
}

async function loadUsers() {
  const sb = db()
  const authUsers = []
  for (let page = 1; ; page++) {
    const { data, error } = await sb.auth.admin.listUsers({ page, perPage: PAGE })
    if (error) throw error
    authUsers.push(...data.users)
    if (data.users.length < PAGE) break
  }
  const profiles = await fetchAll(() => sb.from('profiles').select('id,full_name,avatar_url,role'))
  const byId = new Map(profiles.map((p) => [p.id, p]))
  return authUsers
    .map((u) => {
      const p = byId.get(u.id)
      return {
        id: u.id,
        email: u.email,
        full_name: p?.full_name ?? u.user_metadata?.full_name ?? u.user_metadata?.name ?? null,
        avatar_url: p?.avatar_url ?? u.user_metadata?.avatar_url ?? u.user_metadata?.picture ?? null,
        role: p ? (p.role ?? null) : null,
        created_at: u.created_at,
        last_sign_in_at: u.last_sign_in_at ?? null,
        provider: u.app_metadata?.provider ?? null,
        email_confirmed_at: u.email_confirmed_at ?? null,
      }
    })
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
}

async function loadAll() {
  const sb = db()
  const sources = {
    users: loadUsers,
    reports: () =>
      fetchAll(() =>
        sb.from('user_reports').select('id,user_id,artist_name,report_type,pdf_url,created_at').order('created_at', { ascending: false }),
      ),
    extractions: () =>
      fetchAll(() =>
        sb
          .from('extraction_history')
          .select('id,user_id,distributor,artist_name,total_revenue,total_streams,total_tracks,created_at')
          .order('created_at', { ascending: false }),
      ),
    leads: () => fetchAll(() => sb.from('cfa_leads').select('*').order('updated_at', { ascending: false })),
    invitations: () => fetchAll(() => sb.from('invitations').select('*')),
    lookups: () =>
      fetchAll(() =>
        sb
          .from('api_cache')
          .select('id,query,platform,updated_at,name:data->>name,image:data->>image,followers:data->followers,monthlyListeners:data->monthlyListeners')
          .order('updated_at', { ascending: false }),
      ),
    // Needs supabase/admin_setup.sql; the panel falls back to an estimate.
    mau: async () => {
      const { data, error } = await sb.rpc('admin_monthly_active_users', { months: 36 })
      if (error) throw error
      return data || []
    },
  }
  const keys = Object.keys(sources)
  const settled = await Promise.allSettled(keys.map((k) => sources[k]()))
  const out = { errors: {} }
  settled.forEach((s, i) => {
    out[keys[i]] = s.status === 'fulfilled' ? s.value : null
    if (s.status === 'rejected') out.errors[keys[i]] = s.reason?.message || String(s.reason)
  })
  return out
}

const LEAD_FIELDS = ['follow_up_status', 'assigned_to', 'notes']
const ROLES = ['admin', 'user', 'banned']

// ---------- handler ----------
export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'Method not allowed' })

  let body
  try {
    body = await readBody(req)
  } catch {
    return send(res, 400, { error: 'Invalid JSON' })
  }
  const { action } = body || {}

  try {
    switch (action) {
      case 'loadAll':
        return send(res, 200, await loadAll())

      case 'reportDetail': {
        const { data, error } = await db().from('user_reports').select('*').eq('id', body.id).single()
        if (error) throw error
        return send(res, 200, data)
      }

      case 'updateRole': {
        if (!ROLES.includes(body.role)) return send(res, 400, { error: 'Invalid role.' })
        const { data, error } = await db().from('profiles').update({ role: body.role }).eq('id', body.id).select('id,role')
        if (error) throw error
        if (!data?.length) return send(res, 404, { error: 'This user has no profile row yet.' })
        return send(res, 200, data[0])
      }

      case 'updateLead': {
        const patch = Object.fromEntries(Object.entries(body.patch || {}).filter(([k]) => LEAD_FIELDS.includes(k)))
        patch.updated_at = new Date().toISOString()
        const { data, error } = await db().from('cfa_leads').update(patch).eq('id', body.id).select().single()
        if (error) throw error
        return send(res, 200, data)
      }

      default:
        return send(res, 400, { error: 'Unknown action.' })
    }
  } catch (e) {
    return send(res, e.status || 500, { error: e.message || 'Server error' })
  }
}
