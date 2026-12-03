// All data goes through the panel's own server function (/api/admin).
// The browser never holds a Supabase key.

export async function api(action, payload = {}) {
  const res = await fetch('/api/admin', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, ...payload }),
  })
  let body = null
  try {
    body = await res.json()
  } catch {
    // non-JSON (e.g. the function isn't deployed)
  }
  if (!res.ok) throw new Error(body?.error || `Request failed (${res.status})`)
  return body
}

export const loadAll = () => api('loadAll')
export const loadReportDetail = (id) => api('reportDetail', { id })
export const updateUserRole = (id, role) => api('updateRole', { id, role })
export const updateLead = (id, patch) => api('updateLead', { id, patch })
