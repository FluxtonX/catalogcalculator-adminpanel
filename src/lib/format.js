const compact = new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 1 })
const full = new Intl.NumberFormat()
const money = new Intl.NumberFormat(undefined, { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })
const moneyCompact = new Intl.NumberFormat(undefined, {
  style: 'currency',
  currency: 'USD',
  notation: 'compact',
  maximumFractionDigits: 1,
})

export const fmtNum = (n) => (n == null || Number.isNaN(Number(n)) ? '—' : full.format(Number(n)))
export const fmtCompact = (n) =>
  n == null || Number.isNaN(Number(n)) ? '—' : Math.abs(n) < 10000 ? full.format(Number(n)) : compact.format(Number(n))
export const fmtMoney = (n) =>
  n == null || Number.isNaN(Number(n)) ? '—' : Math.abs(n) < 100000 ? money.format(Number(n)) : moneyCompact.format(Number(n))

export function fmtDate(d) {
  if (!d) return '—'
  return new Date(d).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
}

export function fmtDateTime(d) {
  if (!d) return '—'
  return new Date(d).toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

export function fmtRelative(d) {
  if (!d) return 'Never'
  const diff = Date.now() - new Date(d).getTime()
  const min = Math.round(diff / 60000)
  if (min < 1) return 'Just now'
  if (min < 60) return `${min}m ago`
  const h = Math.round(min / 60)
  if (h < 24) return `${h}h ago`
  const days = Math.round(h / 24)
  if (days < 30) return `${days}d ago`
  const months = Math.round(days / 30)
  if (months < 12) return `${months}mo ago`
  return `${Math.round(months / 12)}y ago`
}

export const REPORT_TYPES = {
  spotify_valuation: 'Spotify',
  youtube_valuation: 'YouTube',
  itunes_valuation: 'iTunes',
}

export const reportTypeLabel = (t) => REPORT_TYPES[t] || (t ? t.replace(/_/g, ' ') : 'Other')

export function initials(nameOrEmail) {
  const s = (nameOrEmail || '?').trim()
  const parts = s.split(/[\s@._-]+/).filter(Boolean)
  return ((parts[0]?.[0] || '?') + (parts[1]?.[0] || '')).toUpperCase()
}

export function toCSV(rows, columns) {
  const esc = (v) => {
    if (v == null) return ''
    const s = typeof v === 'object' ? JSON.stringify(v) : String(v)
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const header = columns.map((c) => esc(c.label)).join(',')
  const body = rows.map((r) => columns.map((c) => esc(c.value(r))).join(',')).join('\n')
  return `${header}\n${body}`
}

export function downloadCSV(filename, csv) {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}
