// Month keys are 'YYYY-MM' in the viewer's local time.
export function monthKey(dateLike) {
  if (!dateLike) return null
  const d = new Date(dateLike)
  if (Number.isNaN(d.getTime())) return null
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

export function monthLabel(key, { long = false } = {}) {
  const [y, m] = key.split('-').map(Number)
  const d = new Date(y, m - 1, 1)
  return d.toLocaleDateString(undefined, long ? { month: 'long', year: 'numeric' } : { month: 'short', year: '2-digit' })
}

// Continuous list of month keys from `start` to the current month.
export function monthRange(startKey, endKey = monthKey(new Date())) {
  const out = []
  let [y, m] = startKey.split('-').map(Number)
  const [ey, em] = endKey.split('-').map(Number)
  while (y < ey || (y === ey && m <= em)) {
    out.push(`${y}-${String(m).padStart(2, '0')}`)
    m += 1
    if (m > 12) {
      m = 1
      y += 1
    }
  }
  return out
}

export function lastNMonths(n) {
  const d = new Date()
  d.setDate(1)
  d.setMonth(d.getMonth() - (n - 1))
  return monthRange(monthKey(d))
}

export function countByMonth(rows, field, months) {
  const counts = Object.fromEntries(months.map((m) => [m, 0]))
  for (const r of rows || []) {
    const k = monthKey(r[field])
    if (k in counts) counts[k] += 1
  }
  return months.map((m) => counts[m])
}

export function cumulativeByMonth(rows, field, months) {
  const first = months[0]
  let running = (rows || []).filter((r) => {
    const k = monthKey(r[field])
    return k && k < first
  }).length
  return countByMonth(rows, field, months).map((c) => (running += c))
}

// Monthly active users. Prefers the server RPC (auth audit log + activity);
// otherwise falls back to what the client can see: last sign-in plus report
// and extraction activity. The fallback undercounts older months because
// auth only keeps each user's *latest* sign-in.
export function monthlyActive({ mau, users, reports, extractions }, months) {
  if (Array.isArray(mau) && mau.length) {
    const map = Object.fromEntries(mau.map((r) => [monthKey(r.month + 'T12:00:00'), Number(r.active_users)]))
    return { values: months.map((m) => map[m] || 0), estimated: false }
  }
  const sets = Object.fromEntries(months.map((m) => [m, new Set()]))
  const add = (k, id) => {
    if (id && sets[k]) sets[k].add(id)
  }
  for (const u of users || []) add(monthKey(u.last_sign_in_at), u.id)
  for (const r of reports || []) add(monthKey(r.created_at), r.user_id)
  for (const e of extractions || []) add(monthKey(e.created_at), e.user_id)
  return { values: months.map((m) => sets[m].size), estimated: true }
}

export function isWithinDays(dateLike, days) {
  if (!dateLike) return false
  return Date.now() - new Date(dateLike).getTime() <= days * 86400000
}

export function groupCount(rows, keyFn) {
  const map = new Map()
  for (const r of rows || []) {
    const k = keyFn(r)
    map.set(k, (map.get(k) || 0) + 1)
  }
  return map
}
