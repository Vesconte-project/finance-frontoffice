import { formatYearTick } from '@/lib/format-date'

/*
 * The Feature Lab's charts (round-3 FeaturesCatalogue, FeaturesDossier, FeaturesSets), plain
 * SVG server components. One series each, in the feature's family hue (or ink); text in ink;
 * the reference marks dashed and named on the chart. Every mark carries a `<title>` for hover
 * and touch, and every chart an accessible name that says what it shows.
 *
 * What they draw is only ever served data or, in fixtures, made-up data (FV-37); a page that
 * has neither draws "Being built" in their place instead.
 */

const INK = 'var(--text)'
const QUIET = 'var(--text-small)'
const GRID = 'var(--line-soft)'

export const signed = (v: number, digits = 3): string => `${v < 0 ? '−' : '+'}${Math.abs(v).toFixed(digits)}`

/** The link to target as a signed bar around zero, then its value: the board's catalogue cell. */
export function LinkBar({ value, max = 0.05, color, subject }: { value: number; max?: number; color: string; subject: string }) {
  const half = 36
  const len = Math.min(1, Math.abs(value) / max) * half
  return (
    <span className="inline-flex items-center gap-2" data-link-bar="">
      <svg width={half * 2} height={10} viewBox={`0 0 ${half * 2} 10`} role="img" aria-label={`${subject}: link ${signed(value)}`}>
        <line x1={half} x2={half} y1={0} y2={10} stroke={QUIET} strokeWidth={1} />
        <rect x={value < 0 ? half - len : half} y={3} width={Math.max(1, len)} height={4} rx={2} fill={color} />
      </svg>
      <span className="w-14 text-right font-mono text-sm tabular-nums text-content-primary">{signed(value)}</span>
    </span>
  )
}

/**
 * The staircase: how often stock-days beat the benchmark in each tenth of the feature, lowest
 * tenth first, against the rate over all test days (dashed, named).
 */
export function Staircase({ steps, base, color, feature, benchmark, horizon }: { steps: readonly number[]; base: number; color: string; feature: string; benchmark: string; horizon: string }) {
  const W = 590
  const H = 290
  const L = 44
  const R = 20
  const T = 18
  const B = 58
  const lo = Math.floor(Math.min(...steps, base) - 1)
  const hi = Math.ceil(Math.max(...steps, base) + 1)
  const x = (i: number) => L + ((W - L - R) * i) / (steps.length - 1)
  const y = (v: number) => T + ((H - T - B) * (hi - v)) / (hi - lo)
  const ticks = Array.from({ length: hi - lo + 1 }, (_, i) => lo + i).filter((v) => v % 2 === 0)
  const label = (i: number) => i === 0 || i === steps.length - 1 || i === Math.round((steps.length - 1) / 2)
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label={`${feature}: share beating ${benchmark} over ${horizon} in each tenth, from ${steps[0]}% to ${steps[steps.length - 1]}%, against ${base}% on all test days`}>
      {ticks.map((v) => (
        <g key={v}>
          <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke={GRID} strokeWidth={1} />
          <text x={L - 8} y={y(v) + 4} textAnchor="end" className="fill-[var(--text-muted)] font-mono text-xs">{v}%</text>
        </g>
      ))}
      <line x1={L} x2={W - R} y1={y(base)} y2={y(base)} stroke={QUIET} strokeWidth={1.25} strokeDasharray="5 4" />
      <text x={W - R} y={y(base) - 6} textAnchor="end" className="fill-[var(--text)] font-mono text-[12px]">all test days {base}%</text>
      <polyline points={steps.map((v, i) => `${x(i)},${y(v)}`).join(' ')} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" />
      {steps.map((v, i) => (
        <g key={i}>
          <circle cx={x(i)} cy={y(v)} r={4.5} fill={color} stroke="var(--surface)" strokeWidth={2}>
            <title>{`Tenth ${i + 1}: ${v}%`}</title>
          </circle>
          {label(i) ? <text x={x(i)} y={y(v) - 10} textAnchor="middle" className="fill-[var(--text)] font-mono text-[12px]">{v}%</text> : null}
          <text x={x(i)} y={H - B + 20} textAnchor="middle" className="fill-[var(--text-muted)] font-mono text-xs">{i + 1}</text>
        </g>
      ))}
      <text x={x(0)} y={H - 10} textAnchor="start" className="fill-[var(--text-muted)] text-[12px]">Lowest {feature}</text>
      <text x={x(steps.length - 1)} y={H - 10} textAnchor="end" className="fill-[var(--text-muted)] text-[12px]">Highest {feature}</text>
    </svg>
  )
}

/** The link in each window over the years, with zero and each half's mean (dashed, named). */
export function LinkOverTime({ windows, windowDays, halves, color, feature }: { windows: readonly Readonly<{ end: string; link: number }>[]; windowDays: number; halves: readonly [number, number]; color: string; feature: string }) {
  const W = 644
  const H = 290
  const L = 44
  const R = 20
  const T = 28
  const B = 34
  const lo = -0.2
  const hi = 0.3
  const n = windows.length
  const x = (i: number) => L + ((W - L - R) * i) / Math.max(1, n - 1)
  const y = (v: number) => T + ((H - T - B) * (hi - Math.max(lo, Math.min(hi, v)))) / (hi - lo)
  const mid = Math.floor(n / 2)
  const years = windows.map((w, i) => ({ i, year: w.end.slice(0, 4) })).filter((w, k, all) => k === 0 || w.year !== all[k - 1].year).filter((w) => Number(w.year) % 2 === 0)
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label={`${feature}: link per ${windowDays}-day window, first half ${signed(halves[0])}, second half ${signed(halves[1])}`}>
      {[-0.2, -0.1, 0, 0.1, 0.2, 0.3].map((v) => (
        <g key={v}>
          <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke={v === 0 ? QUIET : GRID} strokeWidth={1} />
          <text x={L - 8} y={y(v) + 4} textAnchor="end" className="fill-[var(--text-muted)] font-mono text-xs">{v === 0 ? '0' : signed(v, 1)}</text>
        </g>
      ))}
      <line x1={x(mid)} x2={x(mid)} y1={T - 8} y2={H - B} stroke={QUIET} strokeWidth={1} strokeDasharray="2 3" />
      <polyline points={windows.map((w, i) => `${x(i)},${y(w.link)}`).join(' ')} fill="none" stroke={color} strokeWidth={1.5} strokeLinejoin="round" />
      {windows.map((w, i) => (
        <rect key={w.end} x={x(i) - (W - L - R) / n / 2} y={T} width={(W - L - R) / n} height={H - T - B} fill="transparent">
          <title>{`Window to ${w.end}: ${signed(w.link)}`}</title>
        </rect>
      ))}
      <line x1={L} x2={x(mid)} y1={y(halves[0])} y2={y(halves[0])} stroke={INK} strokeWidth={1.25} strokeDasharray="5 4" />
      <line x1={x(mid)} x2={W - R} y1={y(halves[1])} y2={y(halves[1])} stroke={INK} strokeWidth={1.25} strokeDasharray="5 4" />
      <text x={L + 8} y={T + 4} className="fill-[var(--text)] font-mono text-[12px]">First half {signed(halves[0])}</text>
      <text x={x(mid) + 8} y={T + 4} className="fill-[var(--text)] font-mono text-[12px]">Second half {signed(halves[1])}</text>
      {years.map((w) => (
        <text key={w.year} x={x(w.i)} y={H - 10} textAnchor="middle" className="fill-[var(--text-muted)] font-mono text-xs">{formatYearTick(windows[w.i].end) ?? w.year}</text>
      ))}
    </svg>
  )
}

/** One row of the sets compare: A and B on one scale, joined, A in ink and B in the accent (the board's pair colours). */
export function Dumbbell({ a, b, max, label, format }: { a: number; b: number; max: number; label: string; format: (v: number) => string }) {
  const W = 240
  const x = (v: number) => 8 + ((W - 16) * Math.max(0, Math.min(max, v))) / max
  return (
    <svg width="100%" height={16} viewBox={`0 0 ${W} 16`} preserveAspectRatio="none" role="img" aria-label={`${label}: A ${format(a)}, B ${format(b)}`} className="block">
      <line x1={8} x2={W - 8} y1={8} y2={8} stroke={GRID} strokeWidth={1} vectorEffect="non-scaling-stroke" />
      <line x1={x(a)} x2={x(b)} y1={8} y2={8} stroke={QUIET} strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
      <circle cx={x(a)} cy={8} r={4.5} fill={INK} vectorEffect="non-scaling-stroke"><title>{`A ${format(a)}`}</title></circle>
      <circle cx={x(b)} cy={8} r={4.5} fill="var(--surface)" stroke="var(--color-accent)" strokeWidth={2} vectorEffect="non-scaling-stroke"><title>{`B ${format(b)}`}</title></circle>
    </svg>
  )
}

/** A set's alikeness, average |ρ| 0–1, as a dot on a line then its value: the board's Alike cell. */
export function AlikeBar({ value, subject }: { value: number; subject: string }) {
  const W = 100
  return (
    <span className="inline-flex items-center gap-3">
      <svg width={W} height={10} viewBox={`0 0 ${W} 10`} role="img" aria-label={`${subject}: alike ${value.toFixed(2)}`}>
        <line x1={2} x2={W - 2} y1={5} y2={5} stroke={QUIET} strokeWidth={1} />
        <circle cx={2 + (W - 4) * value} cy={5} r={4} fill={INK} />
      </svg>
      <span className="font-mono text-sm tabular-nums">{value.toFixed(2)}</span>
    </span>
  )
}
