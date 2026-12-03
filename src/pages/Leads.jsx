import { useMemo, useState } from 'react'
import { useData } from '../lib/dataContext'
import { updateLead } from '../lib/data'
import { Badge, Drawer, Empty, PageHeader, SortHeader, SourceError, StatTile } from '../components/ui'
import { sortRows } from '../lib/sort'
import { downloadCSV, fmtDate, fmtDateTime, fmtNum, fmtRelative, toCSV } from '../lib/format'

// Same statuses the main app's CRM uses.
const LEAD_STATUSES = ['New', 'In Progress', 'Contacted', 'Follow-up Scheduled', 'Closed / Won', 'Archived']
const STATUS_TONE = {
  New: 'info',
  'In Progress': 'info',
  Contacted: 'neutral',
  'Follow-up Scheduled': 'warn',
  'Closed / Won': 'good',
  Archived: 'neutral',
}

export default function Leads() {
  const { data, loading } = useData()
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('All')
  const [sort, setSort] = useState({ field: 'updated_at', dir: 'desc' })
  const [openId, setOpenId] = useState(null)

  const leads = useMemo(() => data?.leads || [], [data])
  const statusOf = (l) => l.follow_up_status || 'New'

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase()
    const f = leads.filter((l) => {
      if (status !== 'All' && statusOf(l) !== status) return false
      if (!needle) return true
      return `${l.email} ${l.artist_name} ${l.message} ${l.assigned_to}`.toLowerCase().includes(needle)
    })
    return sortRows(f, sort, {
      updated_at: (l) => new Date(l.updated_at || l.created_at).getTime(),
      created_at: (l) => new Date(l.created_at).getTime(),
      inquiry_count: (l) => l.inquiry_count || 0,
    })
  }, [leads, q, status, sort])

  const exportCSV = () =>
    downloadCSV(
      `catalog-calculator-leads-${new Date().toISOString().slice(0, 10)}.csv`,
      toCSV(rows, [
        { label: 'Email', value: (l) => l.email },
        { label: 'Artist', value: (l) => l.artist_name },
        { label: 'Status', value: statusOf },
        { label: 'Assigned to', value: (l) => l.assigned_to },
        { label: 'Inquiries', value: (l) => l.inquiry_count },
        { label: 'Source', value: (l) => l.source },
        { label: 'Marketing opt-in', value: (l) => (l.is_unsubscribed ? 'unsubscribed' : l.marketing_opt_in ? 'yes' : 'no') },
        { label: 'Message', value: (l) => l.message },
        { label: 'Created', value: (l) => l.created_at },
      ]),
    )

  const open = leads.find((l) => l.id === openId)

  return (
    <>
      <PageHeader
        title="Leads"
        subtitle="Quick-estimate and buyout inquiries from the landing page"
        actions={
          <button className="btn btn-sm" onClick={exportCSV} disabled={!rows.length}>
            Export CSV
          </button>
        }
      />
      <SourceError error={data?.errors.leads} what="leads" />

      <div className="stats-row">
        <StatTile label="All leads" value={fmtNum(leads.length)} />
        <StatTile label="New" value={fmtNum(leads.filter((l) => statusOf(l) === 'New').length)} />
        <StatTile
          label="In progress"
          value={fmtNum(leads.filter((l) => ['In Progress', 'Contacted', 'Follow-up Scheduled'].includes(statusOf(l))).length)}
        />
        <StatTile label="Won" value={fmtNum(leads.filter((l) => statusOf(l) === 'Closed / Won').length)} />
      </div>

      <div className="filter-row">
        <input className="search" type="search" placeholder="Search email, artist, message" value={q} onChange={(e) => setQ(e.target.value)} />
        <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
          <option value="All">All statuses</option>
          {LEAD_STATUSES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </div>

      <div className="card table-card">
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Contact</th>
                <SortHeader label="Artist" field="artist_name" sort={sort} setSort={setSort} />
                <th>Status</th>
                <th>Assigned</th>
                <SortHeader label="Inquiries" field="inquiry_count" sort={sort} setSort={setSort} className="num" />
                <SortHeader label="Last activity" field="updated_at" sort={sort} setSort={setSort} />
              </tr>
            </thead>
            <tbody>
              {rows.map((l) => (
                <tr key={l.id} className="clickable" onClick={() => setOpenId(l.id)} tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && setOpenId(l.id)}>
                  <td>
                    <div className="truncate">{l.email}</div>
                    <div className="muted small truncate">{l.source}</div>
                  </td>
                  <td className="strong">{l.artist_name}</td>
                  <td>
                    <Badge tone={STATUS_TONE[statusOf(l)]}>{statusOf(l)}</Badge>
                  </td>
                  <td className="muted">{l.assigned_to || 'Unassigned'}</td>
                  <td className="num">{fmtNum(l.inquiry_count)}</td>
                  <td title={fmtDateTime(l.updated_at)}>{fmtRelative(l.updated_at || l.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length && <Empty>{loading ? 'Loading…' : 'No leads match.'}</Empty>}
        </div>
      </div>

      <Drawer open={!!open} onClose={() => setOpenId(null)} title="Lead">
        {open && <LeadDetail key={open.id} lead={open} />}
      </Drawer>
    </>
  )
}

function LeadDetail({ lead }) {
  const { data, patchRow } = useData()
  const [form, setForm] = useState({
    follow_up_status: lead.follow_up_status || 'New',
    assigned_to: lead.assigned_to || 'Unassigned',
    notes: lead.notes || '',
  })
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState(null)

  const assignees = useMemo(() => {
    const set = new Set(['Unassigned'])
    for (const u of data?.users || []) if (u.role === 'admin') set.add(u.full_name || u.email)
    for (const l of data?.leads || []) if (l.assigned_to) set.add(l.assigned_to)
    return [...set]
  }, [data])

  const dirty =
    form.follow_up_status !== (lead.follow_up_status || 'New') ||
    form.assigned_to !== (lead.assigned_to || 'Unassigned') ||
    form.notes !== (lead.notes || '')

  const save = async () => {
    setSaving(true)
    setMsg(null)
    try {
      const updated = await updateLead(lead.id, form)
      patchRow('leads', lead.id, updated)
      setMsg({ tone: 'ok', text: 'Saved.' })
    } catch (e) {
      setMsg({ tone: 'error', text: e.message })
    } finally {
      setSaving(false)
    }
  }

  const platforms = Array.isArray(lead.platforms_selected) ? lead.platforms_selected : []
  const history = Array.isArray(lead.inquiry_history) ? lead.inquiry_history : []
  const searches = Array.isArray(lead.search_activity) ? lead.search_activity : []

  return (
    <div className="stack-lg">
      <div>
        <h3>{lead.artist_name}</h3>
        <p className="muted">
          <a href={`mailto:${lead.email}`}>{lead.email}</a>
        </p>
        <p className="small">
          {platforms.map((p) => (
            <Badge key={p}>{p}</Badge>
          ))}{' '}
          {lead.is_unsubscribed ? <Badge tone="warn">Unsubscribed</Badge> : lead.marketing_opt_in ? <Badge tone="good">Marketing opt-in</Badge> : null}
        </p>
      </div>

      {lead.message && <blockquote className="quote">{lead.message}</blockquote>}

      <div className="stack">
        <label className="field">
          <span>Status</span>
          <select value={form.follow_up_status} onChange={(e) => setForm({ ...form, follow_up_status: e.target.value })}>
            {LEAD_STATUSES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Assigned to</span>
          <select value={form.assigned_to} onChange={(e) => setForm({ ...form, assigned_to: e.target.value })}>
            {assignees.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Notes</span>
          <textarea rows={4} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
        </label>
        <div className="btn-row">
          <button className="btn btn-primary btn-sm" disabled={!dirty || saving} onClick={save}>
            {saving ? 'Saving…' : 'Save changes'}
          </button>
        </div>
        {msg && <p className={`notice notice-${msg.tone}`}>{msg.text}</p>}
      </div>

      <dl className="kv">
        <dt>Source</dt>
        <dd>{lead.source}</dd>
        <dt>First seen</dt>
        <dd>{fmtDateTime(lead.created_at)}</dd>
        <dt>Last activity</dt>
        <dd>{fmtDateTime(lead.updated_at)}</dd>
      </dl>

      <div>
        <h4>Inquiry history ({history.length})</h4>
        <ul className="timeline">
          {history.map((h, i) => (
            <li key={i}>
              <div className="small muted">{fmtDateTime(h.date)}</div>
              <div>
                <strong>{h.artistName}</strong> {Array.isArray(h.platforms) && <span className="muted small">· {h.platforms.join(', ')}</span>}
              </div>
              {h.message && <div className="small">{h.message}</div>}
            </li>
          ))}
        </ul>
      </div>

      {searches.length > 0 && (
        <div>
          <h4>Searches ({searches.length})</h4>
          <ul className="mini-list">
            {searches.slice(0, 20).map((s, i) => (
              <li key={i}>
                <span className="truncate">{s.artist}</span>
                <span className="muted small">{fmtDate(s.date)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
