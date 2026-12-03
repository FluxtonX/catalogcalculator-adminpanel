import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useData } from '../lib/dataContext'
import { ChartCard, ColumnChart, LineChart } from '../components/charts/Charts'
import { SERIES } from '../lib/series'
import { Avatar, PageHeader, RoleBadge, SourceError, StatTile } from '../components/ui'
import { countByMonth, cumulativeByMonth, lastNMonths, monthKey, monthLabel, monthRange, monthlyActive } from '../lib/metrics'
import { fmtNum, fmtRelative, reportTypeLabel } from '../lib/format'

const RANGES = [
  { id: 6, label: '6 months' },
  { id: 12, label: '12 months' },
  { id: 'all', label: 'All time' },
]

function deltaOf(curr, prev, period = 'last month') {
  if (prev == null) return null
  const diff = curr - prev
  if (diff === 0) return { direction: 'flat', text: `Same as ${period}` }
  const pct = prev > 0 ? ` (${diff > 0 ? '+' : ''}${Math.round((diff / prev) * 100)}%)` : ''
  return { direction: diff > 0 ? 'up' : 'down', text: `${diff > 0 ? '+' : ''}${diff}${pct} vs ${period}` }
}

const PLATFORM_SERIES = [
  { type: 'spotify_valuation', name: 'Spotify', color: SERIES[1] },
  { type: 'youtube_valuation', name: 'YouTube', color: SERIES[2] },
  { type: 'itunes_valuation', name: 'iTunes', color: SERIES[3] },
]

export default function Overview() {
  const { data, derived, loading } = useData()
  const [range, setRange] = useState(12)

  const users = useMemo(() => data?.users || [], [data])
  const reports = useMemo(() => data?.reports || [], [data])
  const extractions = useMemo(() => data?.extractions || [], [data])
  const leads = useMemo(() => data?.leads || [], [data])

  const months = useMemo(() => {
    if (range !== 'all') return lastNMonths(range)
    const first = users.map((u) => monthKey(u.created_at)).filter(Boolean).sort()[0]
    return first ? monthRange(first) : lastNMonths(12)
  }, [range, users])

  const m = useMemo(() => {
    const newUsers = countByMonth(users, 'created_at', months)
    const totalUsers = cumulativeByMonth(users, 'created_at', months)
    const active = monthlyActive(data || {}, months)
    const known = new Set(PLATFORM_SERIES.map((p) => p.type))
    const platformSeries = PLATFORM_SERIES.map((p) => ({
      ...p,
      values: countByMonth(
        reports.filter((r) => r.report_type === p.type),
        'created_at',
        months,
      ),
    }))
    const otherReports = reports.filter((r) => !known.has(r.report_type))
    if (otherReports.length) {
      platformSeries.push({ type: 'other', name: 'Other', color: SERIES.muted, values: countByMonth(otherReports, 'created_at', months) })
    }
    return { newUsers, totalUsers, active, platformSeries }
  }, [users, reports, months, data])

  // KPI numbers always compare this month vs last month, independent of range.
  const kpi = useMemo(() => {
    const two = lastNMonths(2)
    const nu = countByMonth(users, 'created_at', two)
    const now = new Date()
    const prevStart = new Date(now.getFullYear(), now.getMonth() - 1, 1)
    const prevSameDay = new Date(now.getFullYear(), now.getMonth() - 1, now.getDate(), now.getHours(), now.getMinutes())
    const nuPrevToDate = users.filter((u) => {
      const t = new Date(u.created_at)
      return t >= prevStart && t <= prevSameDay
    }).length
    const act = monthlyActive(data || {}, two)
    const rep = countByMonth(reports, 'created_at', two)
    const ext = countByMonth(extractions, 'created_at', two)
    const ld = countByMonth(leads, 'created_at', two)
    return { nu, nuPrevToDate, act, rep, ext, ld, prevName: monthLabel(two[0], { long: true }).split(' ')[0], day: now.getDate() }
  }, [users, reports, extractions, leads, data])

  const recentUsers = users.slice().sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).slice(0, 6)
  const recentlyActive = users
    .filter((u) => u.last_sign_in_at)
    .sort((a, b) => new Date(b.last_sign_in_at) - new Date(a.last_sign_in_at))
    .slice(0, 6)
  const topArtists = useMemo(() => {
    const map = new Map()
    for (const r of reports) {
      const k = (r.artist_name || 'Unknown').trim()
      map.set(k, (map.get(k) || 0) + 1)
    }
    return [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6)
  }, [reports])

  if (!data && loading) return <p className="muted">Loading dashboard…</p>
  if (!data) return null

  const rangeNote = monthLabel(months[0], { long: true }) + ' – ' + monthLabel(months[months.length - 1], { long: true })
  const monthTable = (cols, rowsFn) => ({ columns: ['Month', ...cols], rows: months.map((mo, i) => [monthLabel(mo, { long: true }), ...rowsFn(i)]) })

  return (
    <>
      <PageHeader title="Overview" subtitle="Who's using Catalog Calculator and what they're doing." />
      <SourceError error={data.errors.users} what="users" />

      <div className="stats-row">
        <StatTile hero label="Total users" value={fmtNum(users.length)} hint={`${users.filter((u) => u.role === 'admin').length} admin`} />
        <StatTile
          label="New users this month"
          value={fmtNum(kpi.nu[1])}
          delta={deltaOf(kpi.nu[1], kpi.nuPrevToDate, `same ${kpi.day} days of ${kpi.prevName}`)}
          hint={`${kpi.prevName} total: ${fmtNum(kpi.nu[0])}`}
        />
        <StatTile
          label="Active users this month"
          value={fmtNum(kpi.act.values[1])}
          hint={`${kpi.prevName}: ${fmtNum(kpi.act.values[0])}${kpi.act.estimated ? ' · estimated, run admin SQL for exact' : ''}`}
        />
        <StatTile
          label="Reports generated"
          value={data.reports ? fmtNum(reports.length) : '—'}
          hint={data.reports ? `${kpi.rep[1]} this month` : 'Needs admin SQL'}
        />
        <StatTile
          label="Catalog extractions"
          value={data.extractions ? fmtNum(extractions.length) : '—'}
          hint={data.extractions ? `${kpi.ext[1]} this month` : 'Needs admin SQL'}
        />
        <StatTile label="Leads" value={fmtNum(leads.length)} hint={`${kpi.ld[1]} new this month`} />
      </div>

      <div className="filter-row" role="group" aria-label="Date range">
        {RANGES.map((r) => (
          <button key={r.id} className={`chip ${range === r.id ? 'chip-on' : ''}`} onClick={() => setRange(r.id)} aria-pressed={range === r.id}>
            {r.label}
          </button>
        ))}
        <span className="muted small">{rangeNote}</span>
      </div>

      <div className="grid-2">
        <ChartCard
          title="New users per month"
          subtitle="Accounts created (auth sign-ups)"
          table={monthTable(['New users'], (i) => [fmtNum(m.newUsers[i])])}
        >
          <ColumnChart months={months} series={[{ name: 'New users', values: m.newUsers, color: SERIES[1] }]} />
        </ChartCard>

        <ChartCard
          title="Monthly active users"
          subtitle="Signed in or used the app during the month"
          table={monthTable(['Active users'], (i) => [fmtNum(m.active.values[i])])}
          note={
            m.active.estimated
              ? 'Estimated from each user’s latest sign-in plus report/extraction activity, so older months undercount. Run supabase/admin_setup.sql for exact numbers from the auth log.'
              : null
          }
        >
          <ColumnChart months={months} series={[{ name: 'Active users', values: m.active.values, color: SERIES[1] }]} />
        </ChartCard>

        <ChartCard
          title="Total users"
          subtitle="Running total at the end of each month"
          table={monthTable(['Total users'], (i) => [fmtNum(m.totalUsers[i])])}
        >
          <LineChart months={months} values={m.totalUsers} name="Total users" color={SERIES[1]} />
        </ChartCard>

        <ChartCard
          title="Reports per month"
          subtitle="Saved valuation reports, by platform"
          legend={m.platformSeries}
          table={monthTable(
            [...m.platformSeries.map((s) => s.name), 'Total'],
            (i) => [...m.platformSeries.map((s) => fmtNum(s.values[i])), fmtNum(m.platformSeries.reduce((a, s) => a + s.values[i], 0))],
          )}
        >
          {data.reports ? (
            <ColumnChart months={months} series={m.platformSeries} />
          ) : (
            <SourceError error={data.errors.reports || 'Not available'} what="reports" />
          )}
        </ChartCard>
      </div>

      <div className="grid-3">
        <section className="card">
          <header className="list-head">
            <h3>Newest users</h3>
            <Link to="/users" className="small">
              All users →
            </Link>
          </header>
          <ul className="person-list">
            {recentUsers.map((u) => (
              <li key={u.id}>
                <Avatar src={u.avatar_url} name={u.full_name || u.email} />
                <div className="person-main">
                  <div className="truncate">{u.full_name || u.email}</div>
                  <div className="muted small truncate">{u.email}</div>
                </div>
                <span className="muted small">{fmtRelative(u.created_at)}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="card">
          <header className="list-head">
            <h3>Recently signed in</h3>
          </header>
          <ul className="person-list">
            {recentlyActive.map((u) => (
              <li key={u.id}>
                <Avatar src={u.avatar_url} name={u.full_name || u.email} />
                <div className="person-main">
                  <div className="truncate">{u.full_name || u.email}</div>
                  <div className="muted small">
                    <RoleBadge role={u.role} /> {(() => { const n = derived?.reportsByUser.get(u.id) || 0; return `${n} report${n === 1 ? '' : 's'}` })()}
                  </div>
                </div>
                <span className="muted small">{fmtRelative(u.last_sign_in_at)}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="card">
          <header className="list-head">
            <h3>Most valued artists</h3>
            <Link to="/reports" className="small">
              All reports →
            </Link>
          </header>
          {topArtists.length ? (
            <ol className="rank-list">
              {topArtists.map(([name, count]) => (
                <li key={name}>
                  <span className="truncate">{name}</span>
                  <span className="num muted">{count}</span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="muted small">{data.reports ? 'No reports yet.' : 'Reports need the admin SQL to be visible.'}</p>
          )}
          {reports.length > 0 && (
            <p className="muted small">
              Latest: {reports[0].artist_name} · {reportTypeLabel(reports[0].report_type)} · {fmtRelative(reports[0].created_at)}
            </p>
          )}
        </section>
      </div>
    </>
  )
}
