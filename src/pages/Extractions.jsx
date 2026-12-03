import { useMemo, useState } from 'react'
import { useData } from '../lib/dataContext'
import { Badge, Empty, PageHeader, SortHeader, SourceError, StatTile } from '../components/ui'
import { sortRows } from '../lib/sort'
import { downloadCSV, fmtCompact, fmtDate, fmtDateTime, fmtMoney, fmtNum, toCSV } from '../lib/format'

export default function Extractions() {
  const { data, derived, loading } = useData()
  const [q, setQ] = useState('')
  const [dist, setDist] = useState('all')
  const [sort, setSort] = useState({ field: 'created_at', dir: 'desc' })

  const all = useMemo(() => data?.extractions || [], [data])
  const distributors = useMemo(() => {
    const m = new Map()
    for (const e of all) m.set(e.distributor || 'Unknown', (m.get(e.distributor || 'Unknown') || 0) + 1)
    return [...m.entries()].sort((a, b) => b[1] - a[1])
  }, [all])

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase()
    const f = all.filter((e) => {
      if (dist !== 'all' && (e.distributor || 'Unknown') !== dist) return false
      if (!needle) return true
      const u = derived?.usersById.get(e.user_id)
      return `${e.artist_name || ''} ${u?.email || ''}`.toLowerCase().includes(needle)
    })
    return sortRows(f, sort, {
      created_at: (e) => new Date(e.created_at).getTime(),
      total_revenue: (e) => Number(e.total_revenue) || 0,
      total_streams: (e) => Number(e.total_streams) || 0,
      total_tracks: (e) => Number(e.total_tracks) || 0,
    })
  }, [all, q, dist, sort, derived])

  const sum = (k) => all.reduce((s, e) => s + (Number(e[k]) || 0), 0)

  const exportCSV = () =>
    downloadCSV(
      `catalog-calculator-extractions-${new Date().toISOString().slice(0, 10)}.csv`,
      toCSV(rows, [
        { label: 'Artist', value: (e) => e.artist_name },
        { label: 'Distributor', value: (e) => e.distributor },
        { label: 'Revenue', value: (e) => e.total_revenue },
        { label: 'Streams', value: (e) => e.total_streams },
        { label: 'Tracks', value: (e) => e.total_tracks },
        { label: 'User email', value: (e) => derived?.usersById.get(e.user_id)?.email },
        { label: 'Created', value: (e) => e.created_at },
      ]),
    )

  return (
    <>
      <PageHeader
        title="Catalog extractions"
        subtitle="Distributor catalogs users imported through the extractor"
        actions={
          <button className="btn btn-sm" onClick={exportCSV} disabled={!rows.length}>
            Export CSV
          </button>
        }
      />
      <SourceError error={data?.errors.extractions} what="extractions" />

      {data?.extractions && (
        <div className="stats-row">
          <StatTile label="Extractions" value={fmtNum(all.length)} />
          <StatTile label="Revenue analysed" value={fmtMoney(sum('total_revenue'))} />
          <StatTile label="Streams analysed" value={fmtCompact(sum('total_streams'))} />
          <StatTile label="Tracks analysed" value={fmtCompact(sum('total_tracks'))} />
        </div>
      )}

      <div className="filter-row">
        <input className="search" type="search" placeholder="Search artist or user" value={q} onChange={(e) => setQ(e.target.value)} />
        <select value={dist} onChange={(e) => setDist(e.target.value)} aria-label="Distributor">
          <option value="all">All distributors</option>
          {distributors.map(([d, c]) => (
            <option key={d} value={d}>
              {d} ({c})
            </option>
          ))}
        </select>
      </div>

      <div className="card table-card">
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <SortHeader label="Artist" field="artist_name" sort={sort} setSort={setSort} />
                <th>Distributor</th>
                <th>User</th>
                <SortHeader label="Revenue" field="total_revenue" sort={sort} setSort={setSort} className="num" />
                <SortHeader label="Streams" field="total_streams" sort={sort} setSort={setSort} className="num" />
                <SortHeader label="Tracks" field="total_tracks" sort={sort} setSort={setSort} className="num" />
                <SortHeader label="Date" field="created_at" sort={sort} setSort={setSort} />
              </tr>
            </thead>
            <tbody>
              {rows.map((e) => (
                <tr key={e.id}>
                  <td className="strong">{e.artist_name}</td>
                  <td>
                    <Badge>{e.distributor || 'Unknown'}</Badge>
                  </td>
                  <td className="truncate">{derived?.usersById.get(e.user_id)?.email || <span className="muted">Unknown</span>}</td>
                  <td className="num">{fmtMoney(e.total_revenue)}</td>
                  <td className="num">{fmtNum(e.total_streams)}</td>
                  <td className="num">{fmtNum(e.total_tracks)}</td>
                  <td title={fmtDateTime(e.created_at)}>{fmtDate(e.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length && (
            <Empty>{loading ? 'Loading…' : data?.extractions ? 'No extractions match.' : 'Extractions are hidden until the admin SQL is applied.'}</Empty>
          )}
        </div>
      </div>
    </>
  )
}
