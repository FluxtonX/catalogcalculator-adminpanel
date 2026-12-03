import { supabase } from './supabase'

const PAGE = 1000

// PostgREST caps responses (1000 rows by default), so page until a short page.
async function fetchAll(buildQuery) {
  const rows = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await buildQuery().range(from, from + PAGE - 1)
    if (error) throw error
    rows.push(...(data || []))
    if (!data || data.length < PAGE) break
  }
  return rows
}

function describe(error) {
  if (!error) return null
  return error.message || String(error)
}

// Each source loads independently so one missing table/policy doesn't blank
// the whole panel; failures are reported per source.
export async function loadAll() {
  const sources = {
    users: () => fetchAll(() => supabase.rpc('get_all_users_admin')),
    reports: () =>
      fetchAll(() =>
        supabase
          .from('user_reports')
          .select('id,user_id,artist_name,report_type,pdf_url,created_at')
          .order('created_at', { ascending: false }),
      ),
    extractions: () =>
      fetchAll(() =>
        supabase
          .from('extraction_history')
          .select('id,user_id,distributor,artist_name,total_revenue,total_streams,total_tracks,created_at')
          .order('created_at', { ascending: false }),
      ),
    leads: () =>
      fetchAll(() => supabase.from('cfa_leads').select('*').order('updated_at', { ascending: false })),
    invitations: () => fetchAll(() => supabase.from('invitations').select('*')),
    lookups: () =>
      fetchAll(() =>
        supabase
          .from('api_cache')
          .select(
            'id,query,platform,updated_at,name:data->>name,image:data->>image,followers:data->followers,monthlyListeners:data->monthlyListeners',
          )
          .order('updated_at', { ascending: false }),
      ),
    mau: async () => {
      const { data, error } = await supabase.rpc('admin_monthly_active_users', { months: 36 })
      if (error) throw error
      return data || []
    },
  }

  const keys = Object.keys(sources)
  const settled = await Promise.allSettled(keys.map((k) => sources[k]()))
  const result = { errors: {} }
  settled.forEach((s, i) => {
    const key = keys[i]
    if (s.status === 'fulfilled') {
      result[key] = s.value
    } else {
      result[key] = null
      result.errors[key] = describe(s.reason)
    }
  })
  return result
}

export async function loadReportDetail(id) {
  const { data, error } = await supabase.from('user_reports').select('*').eq('id', id).single()
  if (error) throw error
  return data
}

export async function updateUserRole(userId, role) {
  const { data, error } = await supabase.from('profiles').update({ role }).eq('id', userId).select('id,role')
  if (error) throw error
  if (!data || data.length === 0) {
    throw new Error(
      'No profile row was updated. The user may have no profile yet, or the admin update policy from supabase/admin_setup.sql has not been applied.',
    )
  }
  return data[0]
}

export async function updateLead(id, patch) {
  const { data, error } = await supabase
    .from('cfa_leads')
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single()
  if (error) throw error
  return data
}
