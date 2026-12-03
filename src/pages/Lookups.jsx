import { useMemo, useState } from 'react'
import { useData } from '../lib/dataContext'
import { Avatar, Badge, Empty, PageHeader, SortHeader, SourceError, StatTile } from '../components/ui'
import { sortRows } from '../lib/sort'
import { fmtCompact, fmtDate, fmtDateTime, fmtNum } from '../lib/format'

// api_cache = every artist someone looked up (cached per data provider).
export default function Lookups() {
  const { data, loading } = useData()
  const [q, setQ] = useState('')
  const [platform, setPlatform] = useState('all')
  const [sort, setSort] = useState({ field: 'updated_at', dir: 'desc' })

  const rows0 = useMemo(() => data?.lookups || [], [data])
  const platforms = useMemo(() => {
    const m = new Map()
    for (const r of rows0) m.set(r.platform, (m.get(r.platform) || 0) + 1)
    return [...m.entries()].sort((a, b) => b[1] - a[1])
  }, [rows0])
  const uniqueArtists = useMemo(() => new Set(rows0.map((r) => (r.name || r.query || '').toLowerCase())).size, [rows0])

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase()
    const f = rows0.filter((r) => {
      if (platform !== 'all' && r.platform !== platform) return false
      return !needle || `${r.name || ''} ${r.query || ''}`.toLowerCase().includes(needle)
    })
    return sortRows(f, sort, {
      updated_at: (r) => new Date(r.updated_at).getTime(),
      followers: (r) => Number(r.followers) || null,
      monthlyListeners: (r) => Number(r.monthlyListeners) || null,
      name: (r) => (r.name || r.query || '').toLowerCase(),
    })
  }, [rows0, q, platform, sort])

  return (
    <>
      <PageHeader title="Artist lookups" subtitle="Artists searched in the calculator, from the API cache" />
      <SourceError error={data?.errors.lookups} what="artist lookups" />

      <div className="stats-row">
        <StatTile label="Cached lookups" value={fmtNum(rows0.length)} />
        <StatTile label="Unique artists" value={fmtNum(uniqueArtists)} />
        {platforms.slice(0, 3).map(([p, c]) => (
          <StatTile key={p} label={`From ${p}`} value={fmtNum(c)} />
        ))}
      </div>

      <div className="filter-row">
        <input className="search" type="search" placeholder="Search artist" value={q} onChange={(e) => setQ(e.target.value)} />
        <select value={platform} onChange={(e) => setPlatform(e.target.value)} aria-label="Data source">
          <option value="all">All sources</option>
          {platforms.map(([p, c]) => (
            <option key={p} value={p}>
              {p} ({c})
            </option>
          ))}
        </select>
      </div>

      <div className="card table-card">
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <SortHeader label="Artist" field="name" sort={sort} setSort={setSort} />
                <th>Source</th>
                <SortHeader label="Followers" field="followers" sort={sort} setSort={setSort} className="num" />
                <SortHeader label="Monthly listeners" field="monthlyListeners" sort={sort} setSort={setSort} className="num" />
                <SortHeader label="Last fetched" field="updated_at" sort={sort} setSort={setSort} />
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>
                    <div className="person">
                      <Avatar src={r.image} name={r.name || r.query} size={28} />
                      <div className="person-main">
                        <div className="truncate strong">{r.name || r.query}</div>
                        {r.name && r.query && r.name.toLowerCase() !== r.query.toLowerCase() && (
                          <div className="muted small truncate">searched “{r.query}”</div>
                        )}
                      </div>
                    </div>
                  </td>
                  <td>
                    <Badge>{r.platform}</Badge>
                  </td>
                  <td className="num">{r.followers != null ? fmtCompact(Number(r.followers)) : '—'}</td>
                  <td className="num">{r.monthlyListeners != null ? fmtCompact(Number(r.monthlyListeners)) : '—'}</td>
                  <td title={fmtDateTime(r.updated_at)}>{fmtDate(r.updated_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length && <Empty>{loading ? 'Loading…' : 'No lookups match.'}</Empty>}
        </div>
      </div>
    </>
  )
}
