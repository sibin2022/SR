import { useEffect, useRef, useState } from 'react'
import { day as showDay, money } from '../api'

const HEIGHT = 230
const PAD = { top: 40, right: 16, bottom: 28, left: 48 }

const short = (value) => {
  for (const [size, unit] of [[1e7, 'Cr'], [1e5, 'L'], [1e3, 'K']]) {
    if (value >= size) return `${Number((value / size).toFixed(1))}${unit}`
  }
  return String(value)
}
const dayMonth = (value) => new Date(`${value}T00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })

// Four equal steps of 1, 2, 2.5 or 5 times a power of ten.
function niceStep(max) {
  const rough = Math.max(max, 4) / 4
  const power = 10 ** Math.floor(Math.log10(rough))
  return [1, 2, 2.5, 5, 10].find((n) => n * power >= rough) * power
}

// Long periods are added up into weeks or months, so the line stays readable.
function group(days) {
  const size = days.length > 120 ? 30 : days.length > 45 ? 7 : 1
  const points = []
  for (let end = days.length; end > 0; end -= size) {
    const part = days.slice(Math.max(0, end - size), end)
    points.unshift({
      from: part[0].day, to: part[part.length - 1].day,
      value: part.reduce((sum, d) => sum + Number(d.amount), 0),
    })
  }
  return points
}

export function EarningsChart({ days }) {
  const box = useRef(null)
  const [width, setWidth] = useState(0)
  const [picked, setPicked] = useState(null)

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    observer.observe(box.current)
    return () => observer.disconnect()
  }, [])
  useEffect(() => { setPicked(null) }, [days])

  const points = group(days)
  const peak = points.reduce((best, p, i) => (p.value > points[best].value ? i : best), 0)
  const step = niceStep(points[peak].value || 40_000)
  const inner = { width: Math.max(width - PAD.left - PAD.right, 1), height: HEIGHT - PAD.top - PAD.bottom }
  const x = (i) => PAD.left + (points.length > 1 ? (i / (points.length - 1)) * inner.width : inner.width / 2)
  const y = (value) => PAD.top + inner.height * (1 - value / (step * 4))
  const base = y(0)
  // Smooth between points without going above or below them.
  const line = points.map((p, i) => {
    if (i === 0) return `M${x(0)} ${y(p.value)}`
    const middle = (x(i - 1) + x(i)) / 2
    return `C${middle} ${y(points[i - 1].value)} ${middle} ${y(p.value)} ${x(i)} ${y(p.value)}`
  }).join('')

  const shown = picked ?? (points[peak].value > 0 ? peak : null)
  const point = shown === null ? null : points[shown]
  const every = Math.max(1, Math.ceil(points.length / Math.max(2, Math.floor(inner.width / 90))))

  const pick = (event) => {
    const left = event.clientX - box.current.getBoundingClientRect().left - PAD.left
    setPicked(Math.min(points.length - 1, Math.max(0, Math.round((left / inner.width) * (points.length - 1)))))
  }
  const onKeyDown = (event) => {
    const move = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
    if (!move) return
    event.preventDefault()
    setPicked(Math.min(points.length - 1, Math.max(0, (shown ?? 0) + move)))
  }
  const label = point && `${money(point.value)}, ${point.from === point.to ? dayMonth(point.to) : `${dayMonth(point.from)} to ${dayMonth(point.to)}`}`

  return (
    <div
      className="line-chart" ref={box} tabIndex={0} role="img"
      aria-label={`Value of approved packages from ${showDay(days[0].day)} to ${showDay(days[days.length - 1].day)}. ${label ?? 'None in this period.'}`}
      onPointerMove={pick} onPointerDown={pick} onPointerLeave={() => setPicked(null)} onKeyDown={onKeyDown} onBlur={() => setPicked(null)}
    >
      {width > 0 && (
        <svg width={width} height={HEIGHT} aria-hidden="true">
          <defs>
            <linearGradient id="earnings-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#f5b62e" stopOpacity="0.4" /><stop offset="1" stopColor="#f5b62e" stopOpacity="0.04" />
            </linearGradient>
          </defs>
          {[0, 1, 2, 3, 4].map((n) => (
            <g key={n}>
              <line className="grid" x1={PAD.left} x2={width - PAD.right} y1={y(n * step)} y2={y(n * step)} />
              <text x={PAD.left - 10} y={y(n * step) + 4} textAnchor="end">{short(n * step)}</text>
            </g>
          ))}
          {points.map((p, i) => ((points.length - 1 - i) % every === 0) && (
            <text key={p.from} x={x(i)} y={HEIGHT - 6} textAnchor={i === points.length - 1 ? 'end' : i === 0 ? 'start' : 'middle'}>{dayMonth(p.to)}</text>
          ))}
          <path d={`${line}L${x(points.length - 1)} ${base}L${x(0)} ${base}Z`} fill="url(#earnings-fill)" />
          <path d={line} className="line" />
          {point && (
            <>
              {picked !== null && <line className="crosshair" x1={x(shown)} x2={x(shown)} y1={PAD.top} y2={base} />}
              <circle cx={x(shown)} cy={y(point.value)} r="5.5" className="dot" />
            </>
          )}
        </svg>
      )}
      {width > 0 && point && (
        <span className="tip" style={{ left: Math.min(width - 88, Math.max(88, x(shown))), top: y(point.value) - 40 }}>{label}</span>
      )}
      {!point && <p className="chart-empty">No packages were approved in this period.</p>}
    </div>
  )
}

const COLORS = { Basic: '#f0b030', Silver: '#15161b', Gold: '#c9a98a', Platinum: '#7d8290' }
const RADIUS = 42
const AROUND = 2 * Math.PI * RADIUS

export function PackageDonut({ packages }) {
  const total = packages.reduce((sum, p) => sum + p.members, 0)
  const used = packages.filter((p) => p.members > 0)
  const percent = (members) => (total ? `${((members / total) * 100).toFixed(1)}%` : '0%')
  let start = 0
  return (
    <div className="donut">
      <div className="donut-ring">
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <circle cx="60" cy="60" r={RADIUS} className="ring" />
          {used.map(({ package: name, members }) => {
            const length = (members / total) * AROUND
            const gap = used.length > 1 ? 1.2 : 0
            const slice = (
              <circle
                key={name} cx="60" cy="60" r={RADIUS} stroke={COLORS[name]} transform="rotate(-90 60 60)"
                strokeDasharray={`${Math.max(length - gap, 0.5)} ${AROUND}`} strokeDashoffset={-start}
              >
                <title>{`${name}: ${members} (${percent(members)})`}</title>
              </circle>
            )
            start += length
            return slice
          })}
        </svg>
        <p><strong>{total.toLocaleString('en-IN')}</strong>{total === 1 ? 'User' : 'Users'}</p>
      </div>
      <ul>
        {packages.map(({ package: name, members }) => (
          <li key={name}>
            <i style={{ background: COLORS[name] }} />{name}
            <small>{members}</small><strong>{percent(members)}</strong>
          </li>
        ))}
      </ul>
    </div>
  )
}
