import { useEffect, useRef, useState } from 'react'
import { t } from './lib/i18n.js'
import { day, money, num, short } from './lib/format.js'

const niceMax = (v) => { const p = 10 ** Math.floor(Math.log10(v || 1)); return [1, 2, 3, 4, 5, 8, 10].map((k) => k * p).find((x) => x >= v) }

// Kartochkadagi kichik grafik
export function Spark({ series, kind = 'bars', color }) {
  const max = Math.max(1, ...series), W = 72, H = 36
  if (kind === 'area') {
    const pts = series.map((v, i) => [(i * W) / (series.length - 1), H - 3 - (Math.max(0, v) / max) * (H - 8)])
    const line = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x},${y}`).join('')
    return <svg className="spark" viewBox={`0 0 ${W} ${H}`} aria-hidden><path d={`${line}L${W},${H}L0,${H}z`} fill={color} opacity=".2" /><path d={line} fill="none" stroke={color} strokeWidth="1.8" strokeLinejoin="round" /></svg>
  }
  const top = series.indexOf(Math.max(...series))
  return <svg className="spark" viewBox={`0 0 ${W} ${H}`} aria-hidden>{series.map((v, i) => { const h = Math.max(5, (Math.max(0, v) / max) * H); return <rect key={i} x={i * 10.6} y={H - h} width="7" height={h} rx="3" fill={kind === 'accent' && i === top ? '#e86f00' : color} /> })}</svg>
}

// Kunlik ustunlar: series = [{ key, label, color }]. stacked: ustma-ust; line: ustun ustidan chiziq.
export function Bars({ data, series, stacked, line, isMoney, height = 260, tick, name }) {
  const box = useRef(null)
  const [width, setWidth] = useState(0)
  const [hover, setHover] = useState(null)
  useEffect(() => { const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width)); ro.observe(box.current); return () => ro.disconnect() }, [])
  const L = isMoney ? 66 : 34, B = 26, T = 10, W = Math.max(width - L, 0), step = W / data.length, plot = height - B - T
  const top = Math.max(isMoney ? 1 : 4, ...data.map((d) => (stacked ? series.reduce((s, x) => s + d[x.key], 0) : Math.max(...series.map((x) => d[x.key]), line ? d[line.key] : 0))))
  const max = isMoney ? niceMax(top) : 4 * niceMax(Math.ceil(top / 4)) // sonlar o'qida faqat butun qiymatlar
  const y = (v) => T + plot - (Math.max(0, v) / max) * plot
  const slots = stacked ? 1 : series.length
  const bar = Math.max(1, Math.min(stacked ? 20 : 16, (step * 0.7) / slots - 2)), every = Math.ceil(54 / (step || 1))
  const format = isMoney ? money : num
  const center = (i) => L + step * (i + 0.5)
  const rows = [...series, ...(line ? [line] : [])]
  const path = line && data.map((d, i) => `${i ? 'L' : 'M'}${center(i)},${y(d[line.key])}`).join('')
  const column = (x, top, bottom, round) => { const h = bottom - top, r = round ? Math.min(4, bar / 2, h) : 0; return `M${x},${bottom}v${-(h - r)}q0,${-r} ${r},${-r}h${bar - 2 * r}q${r},0 ${r},${r}v${h - r}z` }
  return (
    <div className="chart" ref={box}>
      {width > 0 && <svg width={width} height={height} role="img" aria-label={rows.map((r) => t(r.label)).join(', ')} onPointerLeave={() => setHover(null)}>
        {[0, 0.25, 0.5, 0.75, 1].map((k) => <g key={k}><line x1={L} x2={width} y1={y(max * k)} y2={y(max * k)} className="grid" /><text x={L - 8} y={y(max * k) + 4} textAnchor="end">{isMoney ? short(max * k) : num(max * k)}</text></g>)}
        {data.map((d, i) => {
          let base = T + plot
          const tops = series.filter((s) => d[s.key] > 0)
          return (
            <g key={d.date} onPointerEnter={() => setHover(i)} onPointerDown={() => setHover(i)}>
              <rect x={L + step * i} y={T} width={step} height={plot + B} className={hover === i ? 'hit on' : 'hit'} />
              {series.map((s, n) => {
                if (d[s.key] <= 0) return null
                if (stacked) { const bottom = base, top = bottom - (d[s.key] / max) * plot; base = top; return <path key={s.key} d={column(center(i) - bar / 2, top, bottom, s === tops.at(-1))} fill={s.color} stroke="#fff" strokeWidth=".8" /> }
                return <path key={s.key} d={column(center(i) - (slots * (bar + 2)) / 2 + n * (bar + 2) + 1, y(d[s.key]), T + plot, true)} fill={s.color} />
              })}
              {(data.length - 1 - i) % every === 0 && <text x={Math.min(center(i), width - 18)} y={height - 7} textAnchor="middle">{tick ? tick(d) : `${Number(d.date.slice(8))}.${d.date.slice(5, 7)}`}</text>}
            </g>
          )
        })}
        {line && <g pointerEvents="none"><path d={`${path}L${center(data.length - 1)},${T + plot}L${center(0)},${T + plot}z`} fill={line.color} opacity=".1" /><path d={path} fill="none" stroke={line.color} strokeWidth="2" strokeLinejoin="round" /></g>}
      </svg>}
      {hover !== null && data[hover] && <div className="tip" style={{ left: Math.min(Math.max(center(hover), 100), width - 100) }}><b>{name ? name(data[hover]) : day(data[hover].date)}</b>{rows.map((r) => <span key={r.key}><i style={{ background: r.color }} />{r.label}: {format(data[hover][r.key])}</span>)}</div>}
      <div className="legend">{rows.map((r) => <span key={r.key}><i style={{ background: r.color }} />{r.label}</span>)}</div>
    </div>
  )
}

export function Donut({ items, label, total }) {
  const sum = items.reduce((s, i) => s + i.value, 0), R = 70, C = 2 * Math.PI * R
  let at = 0
  return (
    <div className="donut">
      <svg viewBox="0 0 190 190" role="img" aria-label={items.map((i) => `${t(i.label)}: ${i.value}`).join(', ')}>
        {!sum && <circle cx="95" cy="95" r={R} fill="none" stroke="#e9e9ee" strokeWidth="28" />}
        {items.map((i) => { const len = sum ? (i.value / sum) * C : 0, from = at; at += len; return len > 0 && <circle key={i.label} cx="95" cy="95" r={R} fill="none" stroke={i.color} strokeWidth="28" strokeDasharray={`${Math.max(len - (len < C ? 2 : 0), 1)} ${C}`} strokeDashoffset={-from} transform="rotate(-90 95 95)"><title>{`${i.label}: ${num(i.value)}`}</title></circle> })}
        <text x="95" y="89" textAnchor="middle" className="donut-label">{label}</text><text x="95" y="112" textAnchor="middle" className="donut-total">{num(total ?? sum)}</text>
      </svg>
      <ul>{items.map((i) => <li key={i.label}><i style={{ background: i.color }} /><b>{num(i.value)}</b> {i.label}</li>)}</ul>
    </div>
  )
}
