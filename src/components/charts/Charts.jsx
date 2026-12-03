import { useLayoutEffect, useRef, useState } from 'react'
import { fmtCompact, fmtNum } from '../../lib/format'
import { monthLabel } from '../../lib/metrics'

// ---------- helpers ----------
function useWidth() {
  const ref = useRef(null)
  const [width, setWidth] = useState(0)
  useLayoutEffect(() => {
    if (!ref.current) return
    const ro = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)))
    ro.observe(ref.current)
    return () => ro.disconnect()
  }, [])
  return [ref, width]
}

function niceScale(max, tickCount = 4) {
  if (max <= 0) return { max: tickCount, ticks: [...Array(tickCount + 1)].map((_, i) => i) }
  const raw = max / tickCount
  const mag = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 5, 10].map((m) => m * mag).find((s) => s >= raw) || raw
  const stepInt = max < tickCount ? 1 : step
  const top = Math.ceil(max / stepInt) * stepInt
  const ticks = []
  for (let v = 0; v <= top + 1e-9; v += stepInt) ticks.push(Math.round(v * 100) / 100)
  return { max: top, ticks }
}

// Column with 4px rounded data-end and square baseline.
function topRoundedRect(x, y, w, h, r = 4) {
  if (h <= 0) return ''
  const rr = Math.min(r, h, w / 2)
  return `M${x},${y + h} V${y + rr} Q${x},${y} ${x + rr},${y} H${x + w - rr} Q${x + w},${y} ${x + w},${y + rr} V${y + h} Z`
}

const M = { top: 16, right: 16, bottom: 28, left: 44 }

function Tooltip({ x, y, containerWidth, title, rows }) {
  const left = Math.min(Math.max(x + 12, 0), containerWidth - 180)
  return (
    <div className="viz-tooltip" style={{ left, top: Math.max(y - 12, 0) }} role="status">
      <div className="viz-tooltip-title">{title}</div>
      {rows.map((r) => (
        <div className="viz-tooltip-row" key={r.name}>
          {r.color && <span className="viz-key" style={{ background: r.color }} />}
          <span className="viz-tooltip-name">{r.name}</span>
          <span className="viz-tooltip-value">{r.value}</span>
        </div>
      ))}
    </div>
  )
}

// ---------- ColumnChart (single or stacked) ----------
export function ColumnChart({ months, series, height = 220, format = fmtNum, labelLast = true }) {
  const [ref, width] = useWidth()
  const [hover, setHover] = useState(null)
  const n = months.length
  const innerW = Math.max(width - M.left - M.right, 10)
  const innerH = height - M.top - M.bottom
  const totals = months.map((_, i) => series.reduce((s, se) => s + (se.values[i] || 0), 0))
  const { max, ticks } = niceScale(Math.max(...totals, 0))
  const band = innerW / Math.max(n, 1)
  const barW = Math.min(24, Math.max(band * 0.62, 4))
  const y = (v) => M.top + innerH - (v / max) * innerH
  const labelEvery = Math.max(1, Math.ceil((n * 48) / innerW))
  const stacked = series.length > 1

  return (
    <div className="viz-plot" ref={ref} onMouseLeave={() => setHover(null)}>
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-label={series.map((s) => s.name).join(', ')}>
          {ticks.map((t) => (
            <g key={t}>
              <line className={t === 0 ? 'viz-baseline' : 'viz-grid'} x1={M.left} x2={width - M.right} y1={y(t)} y2={y(t)} />
              <text className="viz-tick" x={M.left - 8} y={y(t)} dy="0.32em" textAnchor="end">
                {fmtCompact(t)}
              </text>
            </g>
          ))}
          {months.map((m, i) => {
            const cx = M.left + band * i + band / 2
            let acc = 0
            const segs = series.map((se, si) => {
              const v = se.values[i] || 0
              const y0 = y(acc)
              acc += v
              const y1 = y(acc)
              return { si, v, y0, y1, color: se.color }
            })
            const visible = segs.filter((s) => s.v > 0)
            const topIdx = visible.length ? visible[visible.length - 1].si : -1
            return (
              <g key={m}>
                {hover?.i === i && <rect className="viz-hover-band" x={M.left + band * i} y={M.top} width={band} height={innerH} />}
                {visible.map((s) => {
                  const isTop = s.si === topIdx
                  // 2px surface gap between stacked segments
                  const h = Math.max(s.y0 - s.y1 - (isTop ? 0 : 2), 0)
                  return isTop ? (
                    <path key={s.si} d={topRoundedRect(cx - barW / 2, s.y1, barW, s.y0 - s.y1)} fill={s.color} />
                  ) : (
                    <rect key={s.si} x={cx - barW / 2} y={s.y1 + 2} width={barW} height={h} fill={s.color} />
                  )
                })}
                {i % labelEvery === (n - 1) % labelEvery && (
                  <text className="viz-tick" x={cx} y={height - 8} textAnchor="middle">
                    {monthLabel(m)}
                  </text>
                )}
                {labelLast && i === n - 1 && totals[i] > 0 && (
                  <text className="viz-value" x={cx} y={y(totals[i]) - 6} textAnchor="middle">
                    {format(totals[i])}
                  </text>
                )}
                {/* hit target: the whole band, bigger than the mark */}
                <rect
                  x={M.left + band * i}
                  y={M.top}
                  width={band}
                  height={innerH}
                  fill="transparent"
                  onMouseEnter={() => setHover({ i, x: cx, y: y(totals[i]) })}
                />
              </g>
            )
          })}
        </svg>
      )}
      {hover && (
        <Tooltip
          x={hover.x}
          y={hover.y}
          containerWidth={width}
          title={monthLabel(months[hover.i], { long: true })}
          rows={[
            ...series.map((s) => ({ name: s.name, value: format(s.values[hover.i] || 0), color: s.color })),
            ...(stacked ? [{ name: 'Total', value: format(totals[hover.i]) }] : []),
          ]}
        />
      )}
    </div>
  )
}

// ---------- LineChart (single series, area wash, crosshair) ----------
export function LineChart({ months, values, name, color, height = 220, format = fmtNum }) {
  const [ref, width] = useWidth()
  const [hover, setHover] = useState(null)
  const n = months.length
  const innerW = Math.max(width - M.left - M.right, 10)
  const innerH = height - M.top - M.bottom
  const { max, ticks } = niceScale(Math.max(...values, 0))
  const x = (i) => M.left + (n <= 1 ? innerW / 2 : (innerW * i) / (n - 1))
  const y = (v) => M.top + innerH - (v / max) * innerH
  const pts = values.map((v, i) => [x(i), y(v)])
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0]},${p[1]}`).join(' ')
  const area = pts.length ? `${line} L${pts[pts.length - 1][0]},${y(0)} L${pts[0][0]},${y(0)} Z` : ''
  const labelEvery = Math.max(1, Math.ceil((n * 48) / innerW))
  const last = n - 1

  const onMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const px = e.clientX - rect.left
    const i = n <= 1 ? 0 : Math.round(((px - M.left) / innerW) * (n - 1))
    setHover(Math.min(Math.max(i, 0), last))
  }

  return (
    <div className="viz-plot" ref={ref}>
      {width > 0 && (
        <svg
          width={width}
          height={height}
          role="img"
          aria-label={name}
          onMouseMove={onMove}
          onMouseLeave={() => setHover(null)}
        >
          {ticks.map((t) => (
            <g key={t}>
              <line className={t === 0 ? 'viz-baseline' : 'viz-grid'} x1={M.left} x2={width - M.right} y1={y(t)} y2={y(t)} />
              <text className="viz-tick" x={M.left - 8} y={y(t)} dy="0.32em" textAnchor="end">
                {fmtCompact(t)}
              </text>
            </g>
          ))}
          {months.map(
            (m, i) =>
              i % labelEvery === last % labelEvery && (
                <text key={m} className="viz-tick" x={x(i)} y={height - 8} textAnchor="middle">
                  {monthLabel(m)}
                </text>
              ),
          )}
          <path d={area} fill={color} opacity="0.1" />
          <path d={line} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
          {hover != null && <line className="viz-crosshair" x1={x(hover)} x2={x(hover)} y1={M.top} y2={M.top + innerH} />}
          {n > 0 && (
            <>
              <circle cx={pts[hover ?? last][0]} cy={pts[hover ?? last][1]} r="6" className="viz-ring" />
              <circle cx={pts[hover ?? last][0]} cy={pts[hover ?? last][1]} r="4" fill={color} />
              {hover == null && (
                <text className="viz-value" x={pts[last][0]} y={pts[last][1] - 10} textAnchor="end">
                  {format(values[last])}
                </text>
              )}
            </>
          )}
        </svg>
      )}
      {hover != null && (
        <Tooltip
          x={x(hover)}
          y={y(values[hover])}
          containerWidth={width}
          title={monthLabel(months[hover], { long: true })}
          rows={[{ name, value: format(values[hover]), color }]}
        />
      )}
    </div>
  )
}

// ---------- ChartCard: title, legend, table view ----------
export function ChartCard({ title, subtitle, legend, table, children, note }) {
  const [showTable, setShowTable] = useState(false)
  return (
    <section className="card chart-card">
      <header className="chart-head">
        <div>
          <h3>{title}</h3>
          {subtitle && <p className="muted small">{subtitle}</p>}
        </div>
        {table && (
          <button className="btn btn-ghost btn-sm" onClick={() => setShowTable((v) => !v)} aria-pressed={showTable}>
            {showTable ? 'Chart' : 'Table'}
          </button>
        )}
      </header>
      {legend && legend.length > 1 && (
        <ul className="viz-legend">
          {legend.map((l) => (
            <li key={l.name}>
              <span className="viz-key" style={{ background: l.color }} />
              {l.name}
            </li>
          ))}
        </ul>
      )}
      {showTable && table ? (
        <div className="table-wrap chart-table">
          <table>
            <thead>
              <tr>
                {table.columns.map((c) => (
                  <th key={c} className={c === table.columns[0] ? '' : 'num'}>
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.rows.map((r, i) => (
                <tr key={i}>
                  {r.map((v, j) => (
                    <td key={j} className={j ? 'num' : ''}>
                      {v}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        children
      )}
      {note && <p className="muted small chart-note">{note}</p>}
    </section>
  )
}
