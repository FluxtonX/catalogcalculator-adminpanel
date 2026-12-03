import { useEffect } from 'react'
import { initials } from '../lib/format'

export function StatTile({ label, value, delta, hint, hero = false }) {
  return (
    <div className={`card stat ${hero ? 'stat-hero' : ''}`}>
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}</div>
      {delta && (
        <div className={`stat-delta ${delta.direction}`}>
          <span aria-hidden="true">{delta.direction === 'up' ? '▲' : delta.direction === 'down' ? '▼' : '■'}</span>{' '}
          {delta.text}
        </div>
      )}
      {hint && <div className="muted small">{hint}</div>}
    </div>
  )
}

export function Avatar({ src, name, size = 32 }) {
  if (src) {
    return <img className="avatar" src={src} alt="" width={size} height={size} referrerPolicy="no-referrer" />
  }
  return (
    <span className="avatar avatar-fallback" style={{ width: size, height: size }} aria-hidden="true">
      {initials(name)}
    </span>
  )
}

export function RoleBadge({ role }) {
  const r = role || 'no profile'
  return <span className={`badge role-${r.replace(/\s/g, '-')}`}>{r}</span>
}

export function Badge({ children, tone = 'neutral' }) {
  return <span className={`badge tone-${tone}`}>{children}</span>
}

export function Drawer({ open, onClose, title, children }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <aside className="drawer" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <header className="drawer-head">
          <h2>{title}</h2>
          <button className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </header>
        <div className="drawer-body">{children}</div>
      </aside>
    </div>
  )
}

export function SourceError({ error, what }) {
  if (!error) return null
  const notAuthorized = /not authorized|permission|42501/i.test(error)
  const missing = /could not find|does not exist|PGRST202/i.test(error)
  return (
    <div className="notice notice-warn" role="alert">
      <strong>Couldn't load {what}.</strong> {error}
      {(notAuthorized || missing) && (
        <div className="small">
          Run <code>supabase/admin_setup.sql</code> in the Supabase SQL editor, then refresh.
        </div>
      )}
    </div>
  )
}

export function Empty({ children }) {
  return <div className="empty">{children}</div>
}

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="page-header">
      <div>
        <h1>{title}</h1>
        {subtitle && <p className="muted">{subtitle}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </div>
  )
}

export function SortHeader({ label, field, sort, setSort, className = '' }) {
  const active = sort.field === field
  return (
    <th className={className} aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
      <button
        className="th-sort"
        onClick={() => setSort({ field, dir: active && sort.dir === 'desc' ? 'asc' : 'desc' })}
      >
        {label}
        <span className="sort-ind" aria-hidden="true">
          {active ? (sort.dir === 'asc' ? '↑' : '↓') : ''}
        </span>
      </button>
    </th>
  )
}
