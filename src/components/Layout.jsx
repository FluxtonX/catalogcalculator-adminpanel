import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { useData } from '../lib/dataContext'
import { fmtRelative } from '../lib/format'

const NAV = [
  { to: '/', label: 'Overview', icon: '◧', end: true },
  { to: '/users', label: 'Users', icon: '◉', count: (d) => d?.users?.length },
  { to: '/reports', label: 'Reports', icon: '▤', count: (d) => d?.reports?.length },
  { to: '/extractions', label: 'Extractions', icon: '⇣', count: (d) => d?.extractions?.length },
  { to: '/leads', label: 'Leads', icon: '✉', count: (d) => d?.leads?.length },
  { to: '/lookups', label: 'Artist lookups', icon: '♫', count: (d) => d?.lookups?.length },
]

export default function Layout() {
  const { user, signOut } = useAuth()
  const { data, loading, loadedAt, refresh } = useData()
  // The admin SQL isn't applied, or this login isn't the shared admin account.
  const blocked = data && /not authorized|could not find|42501|PGRST202/i.test(data.errors.users || data.errors.mau || '')

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">CC</span>
          <div>
            <div className="brand-name">Catalog Calculator</div>
            <div className="brand-sub">Admin</div>
          </div>
        </div>
        <nav>
          {NAV.map((n) => {
            const c = n.count?.(data)
            return (
              <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
                <span className="nav-icon" aria-hidden="true">
                  {n.icon}
                </span>
                <span className="nav-label">{n.label}</span>
                {c != null && <span className="nav-count">{c}</span>}
              </NavLink>
            )
          })}
        </nav>
        <div className="sidebar-foot">
          <div className="small muted truncate" title={user?.email}>
            {user?.email}
          </div>
          <button className="btn btn-ghost btn-sm" onClick={signOut}>
            Sign out
          </button>
        </div>
      </aside>

      <main className="main">
        <div className="topbar">
          <span className="muted small">
            {loading ? 'Loading…' : loadedAt ? `Updated ${fmtRelative(loadedAt).toLowerCase()}` : ''}
          </span>
          <button className="btn btn-sm" onClick={refresh} disabled={loading}>
            {loading ? 'Refreshing…' : 'Refresh'}
          </button>
        </div>
        {blocked && (
          <div className="notice notice-warn">
            <strong>Some data is hidden.</strong> Either <code>supabase/admin_setup.sql</code> hasn't been run in the
            Supabase SQL editor yet, or you're signed in as <code>{user?.email}</code>, which isn't the panel's admin
            login listed in that file.
          </div>
        )}
        <Outlet />
      </main>
    </div>
  )
}
