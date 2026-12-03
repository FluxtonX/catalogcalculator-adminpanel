import { useEffect, useMemo, useState } from 'react'
import { useData } from '../lib/dataContext'
import { loadReportDetail } from '../lib/data'
import { Avatar, Badge, Drawer, Empty, PageHeader, SortHeader, SourceError } from '../components/ui'
import { sortRows } from '../lib/sort'
import { downloadCSV, fmtDate, fmtDateTime, fmtMoney, fmtNum, REPORT_TYPES, reportTypeLabel, toCSV } from '../lib/format'

export default function Reports() {
  const { data, derived, loading } = useData()
  const [q, setQ] = useState('')
  const [type, setType] = useState('all')
  const [sort, setSort] = useState({ field: 'created_at', dir: 'desc' })
  const [openId, setOpenId] = useState(null)

  const reports = useMemo(() => data?.reports || [], [data])
  const userOf = (r) => derived?.usersById.get(r.user_id)

  const types = useMemo(() => [...new Set(reports.map((r) => r.report_type).filter(Boolean))], [reports])

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase()
    const f = reports.filter((r) => {
      if (type !== 'all' && r.report_type !== type) return false
      if (!needle) return true
      const u = derived?.usersById.get(r.user_id)
      return `${r.artist_name || ''} ${u?.email || ''} ${u?.full_name || ''}`.toLowerCase().includes(needle)
    })
    return sortRows(f, sort, {
      created_at: (r) => new Date(r.created_at).getTime(),
      user: (r) => derived?.usersById.get(r.user_id)?.email || '',
    })
  }, [reports, q, type, sort, derived])

  const exportCSV = () =>
    downloadCSV(
      `catalog-calculator-reports-${new Date().toISOString().slice(0, 10)}.csv`,
      toCSV(rows, [
        { label: 'Artist', value: (r) => r.artist_name },
        { label: 'Platform', value: (r) => reportTypeLabel(r.report_type) },
        { label: 'User email', value: (r) => userOf(r)?.email },
        { label: 'Created', value: (r) => r.created_at },
      ]),
    )

  return (
    <>
      <PageHeader
        title="Reports"
        subtitle={data?.reports ? `${fmtNum(reports.length)} saved valuation reports` : 'Saved valuation reports'}
        actions={
          <button className="btn btn-sm" onClick={exportCSV} disabled={!rows.length}>
            Export CSV
          </button>
        }
      />
      <SourceError error={data?.errors.reports} what="reports" />

      <div className="filter-row">
        <input className="search" type="search" placeholder="Search artist or user" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="chips" role="group" aria-label="Platform">
          {['all', ...new Set([...Object.keys(REPORT_TYPES), ...types])].map((t) => (
            <button key={t} className={`chip ${type === t ? 'chip-on' : ''}`} onClick={() => setType(t)} aria-pressed={type === t}>
              {t === 'all' ? 'All' : reportTypeLabel(t)}
              <span className="chip-count">{t === 'all' ? reports.length : reports.filter((r) => r.report_type === t).length}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="card table-card">
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <SortHeader label="Artist" field="artist_name" sort={sort} setSort={setSort} />
                <th>Platform</th>
                <SortHeader label="User" field="user" sort={sort} setSort={setSort} />
                <SortHeader label="Created" field="created_at" sort={sort} setSort={setSort} />
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const u = userOf(r)
                return (
                  <tr key={r.id} className="clickable" onClick={() => setOpenId(r.id)} tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && setOpenId(r.id)}>
                    <td className="strong">{r.artist_name || '—'}</td>
                    <td>
                      <Badge>{reportTypeLabel(r.report_type)}</Badge>
                    </td>
                    <td>
                      <div className="person">
                        <Avatar src={u?.avatar_url} name={u?.full_name || u?.email} size={24} />
                        <span className="truncate">{u?.email || <span className="muted">Unknown user</span>}</span>
                      </div>
                    </td>
                    <td title={fmtDateTime(r.created_at)}>{fmtDate(r.created_at)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {!rows.length && <Empty>{loading ? 'Loading…' : data?.reports ? 'No reports match.' : 'Reports are hidden until the admin SQL is applied.'}</Empty>}
        </div>
      </div>

      <Drawer open={!!openId} onClose={() => setOpenId(null)} title="Report">
        {openId && <ReportDetail id={openId} user={userOf(reports.find((r) => r.id === openId) || {})} />}
      </Drawer>
    </>
  )
}

function ReportDetail({ id, user }) {
  const [state, setState] = useState({ loading: true })
  useEffect(() => {
    let alive = true
    loadReportDetail(id)
      .then((report) => alive && setState({ loading: false, report }))
      .catch((e) => alive && setState({ loading: false, error: e.message }))
    return () => {
      alive = false
    }
  }, [id])

  if (state.loading) return <p className="muted">Loading report…</p>
  if (state.error) return <p className="notice notice-error">{state.error}</p>
  const r = state.report
  const v = r.report_data?.valuations || {}
  const valuationKeys = Object.keys(v).filter((k) => typeof v[k] === 'number')

  return (
    <div className="stack-lg">
      <div>
        <h3>{r.artist_name}</h3>
        <p className="muted">
          {reportTypeLabel(r.report_type)} · {fmtDateTime(r.created_at)}
        </p>
        {user && <p className="small">By {user.full_name ? `${user.full_name} (${user.email})` : user.email}</p>}
      </div>
      {valuationKeys.length > 0 && (
        <div className="val-grid">
          {valuationKeys.map((k) => (
            <div key={k} className="val-cell">
              <div className="stat-label">{k.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase())}</div>
              <div className="val-value">{fmtMoney(v[k])}</div>
            </div>
          ))}
        </div>
      )}
      <details>
        <summary>Raw report data</summary>
        <pre className="json">{JSON.stringify(r.report_data, null, 2)}</pre>
      </details>
    </div>
  )
}
