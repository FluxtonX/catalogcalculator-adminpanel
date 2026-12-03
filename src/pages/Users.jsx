import { useMemo, useState } from 'react'
import { useData } from '../lib/dataContext'
import { updateUserRole } from '../lib/data'
import { Avatar, Badge, Drawer, Empty, PageHeader, RoleBadge, SortHeader, SourceError } from '../components/ui'
import { sortRows } from '../lib/sort'
import { downloadCSV, fmtDate, fmtDateTime, fmtMoney, fmtNum, fmtRelative, reportTypeLabel, toCSV } from '../lib/format'
import { isWithinDays, monthKey, monthLabel } from '../lib/metrics'

const ROLES = ['admin', 'user', 'banned']
const ACTIVITY = [
  { id: 'all', label: 'Any activity' },
  { id: '7', label: 'Signed in last 7 days' },
  { id: '30', label: 'Signed in last 30 days' },
  { id: 'dormant', label: 'Not seen in 90+ days' },
  { id: 'never', label: 'Never signed in' },
]

export default function Users() {
  const { data, derived, loading } = useData()
  const [q, setQ] = useState('')
  const [role, setRole] = useState('all')
  const [activity, setActivity] = useState('all')
  const [joined, setJoined] = useState('all')
  const [sort, setSort] = useState({ field: 'created_at', dir: 'desc' })
  const [selectedId, setSelectedId] = useState(null)

  const users = useMemo(() => data?.users || [], [data])
  const joinMonths = useMemo(
    () => [...new Set(users.map((u) => monthKey(u.created_at)).filter(Boolean))].sort().reverse(),
    [users],
  )

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase()
    const filtered = users.filter((u) => {
      if (needle && !`${u.full_name || ''} ${u.email || ''}`.toLowerCase().includes(needle)) return false
      if (role !== 'all' && (u.role || 'none') !== role) return false
      if (joined !== 'all' && monthKey(u.created_at) !== joined) return false
      if (activity === '7' && !isWithinDays(u.last_sign_in_at, 7)) return false
      if (activity === '30' && !isWithinDays(u.last_sign_in_at, 30)) return false
      if (activity === 'dormant' && (!u.last_sign_in_at || isWithinDays(u.last_sign_in_at, 90))) return false
      if (activity === 'never' && u.last_sign_in_at) return false
      return true
    })
    return sortRows(filtered, sort, {
      name: (u) => (u.full_name || u.email || '').toLowerCase(),
      created_at: (u) => new Date(u.created_at).getTime(),
      last_sign_in_at: (u) => (u.last_sign_in_at ? new Date(u.last_sign_in_at).getTime() : null),
      reports: (u) => derived?.reportsByUser.get(u.id) || 0,
      extractions: (u) => derived?.extractionsByUser.get(u.id) || 0,
    })
  }, [users, q, role, activity, joined, sort, derived])

  const exportCSV = () => {
    const csv = toCSV(rows, [
      { label: 'Name', value: (u) => u.full_name },
      { label: 'Email', value: (u) => u.email },
      { label: 'Role', value: (u) => u.role },
      { label: 'Provider', value: (u) => u.provider },
      { label: 'Joined', value: (u) => u.created_at },
      { label: 'Last sign-in', value: (u) => u.last_sign_in_at },
      { label: 'Reports', value: (u) => derived?.reportsByUser.get(u.id) || 0 },
      { label: 'Extractions', value: (u) => derived?.extractionsByUser.get(u.id) || 0 },
    ])
    downloadCSV(`catalog-calculator-users-${new Date().toISOString().slice(0, 10)}.csv`, csv)
  }

  const hasProvider = users.some((u) => u.provider)
  const selected = users.find((u) => u.id === selectedId)

  return (
    <>
      <PageHeader
        title="Users"
        subtitle={`${fmtNum(users.length)} accounts · showing ${fmtNum(rows.length)}`}
        actions={
          <button className="btn btn-sm" onClick={exportCSV} disabled={!rows.length}>
            Export CSV
          </button>
        }
      />
      <SourceError error={data?.errors.users} what="users" />

      <div className="filter-row">
        <input className="search" type="search" placeholder="Search name or email" value={q} onChange={(e) => setQ(e.target.value)} />
        <select value={role} onChange={(e) => setRole(e.target.value)} aria-label="Role">
          <option value="all">All roles</option>
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
          <option value="none">No profile</option>
        </select>
        <select value={activity} onChange={(e) => setActivity(e.target.value)} aria-label="Activity">
          {ACTIVITY.map((a) => (
            <option key={a.id} value={a.id}>
              {a.label}
            </option>
          ))}
        </select>
        <select value={joined} onChange={(e) => setJoined(e.target.value)} aria-label="Joined month">
          <option value="all">Joined any month</option>
          {joinMonths.map((m) => (
            <option key={m} value={m}>
              Joined {monthLabel(m, { long: true })}
            </option>
          ))}
        </select>
      </div>

      <div className="card table-card">
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <SortHeader label="User" field="name" sort={sort} setSort={setSort} />
                <th>Role</th>
                {hasProvider && <th>Sign-in</th>}
                <SortHeader label="Joined" field="created_at" sort={sort} setSort={setSort} />
                <SortHeader label="Last sign-in" field="last_sign_in_at" sort={sort} setSort={setSort} />
                <SortHeader label="Reports" field="reports" sort={sort} setSort={setSort} className="num" />
                <SortHeader label="Extractions" field="extractions" sort={sort} setSort={setSort} className="num" />
              </tr>
            </thead>
            <tbody>
              {rows.map((u) => (
                <tr key={u.id} className="clickable" onClick={() => setSelectedId(u.id)} tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && setSelectedId(u.id)}>
                  <td>
                    <div className="person">
                      <Avatar src={u.avatar_url} name={u.full_name || u.email} />
                      <div className="person-main">
                        <div className="truncate">{u.full_name || <span className="muted">No name</span>}</div>
                        <div className="muted small truncate">{u.email}</div>
                      </div>
                    </div>
                  </td>
                  <td>
                    <RoleBadge role={u.role} />
                  </td>
                  {hasProvider && <td className="muted">{u.provider || '—'}</td>}
                  <td title={fmtDateTime(u.created_at)}>{fmtDate(u.created_at)}</td>
                  <td title={fmtDateTime(u.last_sign_in_at)}>{fmtRelative(u.last_sign_in_at)}</td>
                  <td className="num">{data?.reports ? fmtNum(derived?.reportsByUser.get(u.id) || 0) : '—'}</td>
                  <td className="num">{data?.extractions ? fmtNum(derived?.extractionsByUser.get(u.id) || 0) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length && <Empty>{loading ? 'Loading users…' : 'No users match these filters.'}</Empty>}
        </div>
      </div>

      <Drawer open={!!selected} onClose={() => setSelectedId(null)} title="User details">
        {selected && <UserDetail user={selected} />}
      </Drawer>
    </>
  )
}

function UserDetail({ user }) {
  const { data, patchRow } = useData()
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState(null)
  const reports = (data?.reports || []).filter((r) => r.user_id === user.id)
  const extractions = (data?.extractions || []).filter((e) => e.user_id === user.id)
  const leads = (data?.leads || []).filter((l) => l.email?.toLowerCase() === user.email?.toLowerCase())

  const changeRole = async (role) => {
    if (role === user.role) return
    const verb = role === 'banned' ? 'ban' : `make ${role}`
    if (!window.confirm(`Are you sure you want to ${verb} ${user.email}?`)) return
    setSaving(true)
    setMsg(null)
    try {
      await updateUserRole(user.id, role)
      patchRow('users', user.id, { role })
      setMsg({ tone: 'ok', text: `Role changed to ${role}.` })
    } catch (e) {
      setMsg({ tone: 'error', text: e.message })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="stack-lg">
      <div className="person person-lg">
        <Avatar src={user.avatar_url} name={user.full_name || user.email} size={56} />
        <div className="person-main">
          <h3>{user.full_name || 'No name'}</h3>
          <div className="muted">{user.email}</div>
        </div>
      </div>

      <dl className="kv">
        <dt>Role</dt>
        <dd>
          <RoleBadge role={user.role} />
        </dd>
        <dt>Joined</dt>
        <dd>{fmtDateTime(user.created_at)}</dd>
        <dt>Last sign-in</dt>
        <dd>
          {fmtDateTime(user.last_sign_in_at)} <span className="muted">({fmtRelative(user.last_sign_in_at)})</span>
        </dd>
        {user.provider && (
          <>
            <dt>Signs in with</dt>
            <dd>{user.provider}</dd>
          </>
        )}
        {'email_confirmed_at' in user && (
          <>
            <dt>Email confirmed</dt>
            <dd>{user.email_confirmed_at ? fmtDate(user.email_confirmed_at) : 'No'}</dd>
          </>
        )}
        <dt>User ID</dt>
        <dd>
          <code className="small">{user.id}</code>
        </dd>
      </dl>

      <div>
        <h4>Change role</h4>
        <div className="btn-row">
          {ROLES.map((r) => (
            <button
              key={r}
              className={`btn btn-sm ${user.role === r ? 'btn-primary' : ''} ${r === 'banned' ? 'btn-danger' : ''}`}
              disabled={saving || user.role === r || !user.role}
              onClick={() => changeRole(r)}
            >
              {r === 'banned' ? 'Ban' : r}
            </button>
          ))}
        </div>
        {!user.role && <p className="muted small">This user has no profile row yet (they haven't completed sign-in on the main app).</p>}
        {msg && <p className={`notice notice-${msg.tone}`}>{msg.text}</p>}
      </div>

      <div>
        <h4>Reports ({data?.reports ? reports.length : '—'})</h4>
        {reports.length ? (
          <ul className="mini-list">
            {reports.slice(0, 20).map((r) => (
              <li key={r.id}>
                <span className="truncate">{r.artist_name}</span>
                <Badge>{reportTypeLabel(r.report_type)}</Badge>
                <span className="muted small">{fmtDate(r.created_at)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted small">{data?.reports ? 'No saved reports.' : 'Run the admin SQL to see reports.'}</p>
        )}
      </div>

      <div>
        <h4>Catalog extractions ({data?.extractions ? extractions.length : '—'})</h4>
        {extractions.length ? (
          <ul className="mini-list">
            {extractions.slice(0, 20).map((e) => (
              <li key={e.id}>
                <span className="truncate">{e.artist_name}</span>
                <span className="muted small">{e.distributor}</span>
                <span className="num">{fmtMoney(e.total_revenue)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted small">{data?.extractions ? 'No extractions.' : 'Run the admin SQL to see extractions.'}</p>
        )}
      </div>

      {leads.length > 0 && (
        <div>
          <h4>Lead record</h4>
          {leads.map((l) => (
            <p key={l.id} className="small">
              {l.artist_name} · <Badge>{l.follow_up_status}</Badge> · {l.inquiry_count} inquiries
            </p>
          ))}
        </div>
      )}
    </div>
  )
}
