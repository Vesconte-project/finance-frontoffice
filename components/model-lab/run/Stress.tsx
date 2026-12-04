import MissingValue from '@/components/ui/MissingValue'
import type { StressBlock, StressScenario } from '@/lib/model-lab/contract'
import { reasonText, reasonWord } from '@/lib/model-lab/results'

/*
 * Stress by re-simulation (finance-backend B2.4), block 6. Ink only; position carries the
 * number. Points ahead of the benchmark are the measure throughout, so the three views
 * read against one zero line.
 */

const pts = (x: number) => `${x > 0 ? '+' : x < 0 ? '−' : ''}${Math.abs(x).toFixed(1)} pts`
const NAMES: Readonly<Record<StressScenario['scenario'], string>> = { base: 'As run', costs_x2: 'Costs ×2', delay_1d: 'One day late' }
const ORDER: readonly StressScenario['scenario'][] = ['base', 'costs_x2', 'delay_1d']

/** As run → costs ×2 → one day late: points ahead on one axis, joined from the run as it was. */
export function StressSlope({ stress }: { stress: StressBlock }) {
  const rows = ORDER.map((k) => stress.scenarios.find((s) => s.scenario === k) ?? null)
  const values = rows.map((r) => r?.excessPoints ?? null)
  const known = values.filter((x): x is number => x !== null)
  const lo = Math.min(0, ...known)
  const hi = Math.max(0, ...known)
  const pad = (hi - lo || 1) * 0.12
  const W = 360
  const H = 132
  const top = 14
  const bottom = 22
  const x = (i: number) => 72 + i * ((W - 140) / 2)
  const y = (v: number) => top + ((hi + pad - v) / (hi - lo + 2 * pad)) * (H - top - bottom)
  const base = values[0]
  const label = `Points ahead of the benchmark: ${rows.map((r, i) => `${NAMES[ORDER[i]]} ${values[i] === null ? 'not calculated' : pts(values[i]!)}`).join(', ')}`
  return (
    <figure className="space-y-2" data-stress-slope="">
      <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full max-w-[28rem]" role="img" aria-label={label}>
        <line x1={x(0) - 12} x2={x(2) + 12} y1={y(0)} y2={y(0)} stroke="var(--line-strong)" strokeDasharray="2 3" />
        <text x={x(2) + 16} y={y(0) + 3} className="fill-[var(--text-muted)] font-mono text-[10px]">0</text>
        {base !== null ? values.slice(1).map((v, i) => (v === null ? null : (
          <line key={i} x1={x(0)} y1={y(base)} x2={x(i + 1)} y2={y(v)} stroke="var(--text)" strokeWidth={1.4} />
        ))) : null}
        {values.map((v, i) => (
          <g key={ORDER[i]} data-stress-point={ORDER[i]}>
            <text x={x(i)} y={H - 6} textAnchor="middle" className="fill-[var(--text-muted)] text-[10px]">{NAMES[ORDER[i]]}</text>
            {v === null ? (
              <circle cx={x(i)} cy={y(0)} r={4} fill="var(--surface)" stroke="var(--text-muted)" strokeDasharray="2 2" />
            ) : (
              <>
                <circle cx={x(i)} cy={y(v)} r={i === 0 ? 4.5 : 3.5} fill={i === 0 ? 'var(--surface)' : 'var(--text)'} stroke="var(--text)" strokeWidth={i === 0 ? 2 : 1} />
                <text x={i === 0 ? x(i) - 9 : x(i) + 9} y={y(v) + 3} textAnchor={i === 0 ? 'end' : 'start'} className="fill-[var(--text)] font-mono text-[10px]">{pts(v)}</text>
              </>
            )}
          </g>
        ))}
      </svg>
      {rows.some((r) => r && r.excessPoints === null) ? (
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-caption text-content-muted">
          {rows.map((r, i) => (r && r.excessPoints === null ? (
            <li key={ORDER[i]} className="inline-flex items-center gap-1.5">{NAMES[ORDER[i]]} <MissingValue variant="label" reason={reasonWord(r.reason ?? undefined)} detail={reasonText(r.reason ?? undefined)} subject={NAMES[ORDER[i]]} /></li>
          ) : null))}
        </ul>
      ) : null}
    </figure>
  )
}

/** The cost axis from 0 to the grid's highest cost: the run's assumed cost and where the lead reaches zero. */
export function BreakEven({ stress }: { stress: StressBlock }) {
  const b = stress.breakEven
  const end = Math.max(b.gridMaxCostBps, b.assumedCostBps, b.costBps ?? 0, 1)
  const at = (v: number) => `${(v / end) * 100}%`
  return (
    <figure className="space-y-2" data-break-even="">
      <div className="relative mx-1 h-10 max-w-[28rem]" role="img" aria-label={`Cost per trade, 0 to ${end} bps: assumed ${b.assumedCostBps} bps${b.costBps !== null ? `, lead gone at ${b.costBps.toFixed(0)} bps` : ''}`}>
        <span className="absolute inset-x-0 top-4 border-t border-[var(--line-strong)]" />
        {b.costBps !== null ? <span className="absolute top-4 h-0 border-t-2 border-[var(--text)]" style={{ left: 0, width: at(b.costBps) }} /> : null}
        <span className="absolute top-2 h-4 border-l border-[var(--text-muted)]" style={{ left: at(b.assumedCostBps) }} data-assumed-cost="" />
        <span className="absolute top-[1.625rem] -translate-x-1/2 whitespace-nowrap font-mono text-[10px] text-content-muted" style={{ left: at(b.assumedCostBps) }}>{b.assumedCostBps} assumed</span>
        {b.costBps !== null ? (
          <>
            <span className="absolute top-4 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rotate-45 border-[1.5px] border-[var(--text)] bg-[var(--surface)]" style={{ left: at(b.costBps) }} data-break-even-mark="" />
            <span className="absolute -top-1 -translate-x-1/2 whitespace-nowrap font-mono text-[10px] text-content-primary" style={{ left: at(b.costBps) }}>{b.costBps.toFixed(0)} bps</span>
          </>
        ) : null}
        <span className="absolute right-0 top-[1.625rem] font-mono text-[10px] text-content-muted">{end} bps</span>
      </div>
      {b.costBps === null ? (
        <p className="inline-flex items-center gap-1.5 text-caption text-content-muted">Break-even <MissingValue variant="label" reason={reasonWord(b.reason ?? undefined)} detail={reasonText(b.reason ?? undefined)} subject="Break-even cost" /></p>
      ) : null}
    </figure>
  )
}

/** Each third of the trading days: points ahead as small bars around zero. */
export function Thirds({ stress }: { stress: StressBlock }) {
  const rows = [...stress.subPeriods].sort((a, b) => a.period - b.period)
  const top = Math.max(1, ...rows.map((r) => Math.abs(r.excessPoints ?? 0)))
  return (
    <ul className="grid max-w-[28rem] grid-cols-3 gap-3" data-thirds="">
      {rows.map((r) => (
        <li key={r.period} className="space-y-1" data-third={r.period}>
          <span className="block text-caption text-content-muted">{['First', 'Middle', 'Last'][r.period - 1] ?? `Part ${r.period}`} third</span>
          {r.excessPoints === null ? (
            <MissingValue variant="label" reason={reasonWord(r.reason ?? undefined)} detail={reasonText(r.reason ?? undefined)} subject={`Third ${r.period}`} />
          ) : (
            <>
              <span aria-hidden="true" className="relative block h-8 border-l border-[var(--line)]">
                <span className="absolute inset-x-0 top-1/2 border-t border-dashed border-[var(--line-strong)]" />
                <i
                  className="absolute left-1/4 block w-1/2 bg-[var(--text)]"
                  style={r.excessPoints >= 0
                    ? { bottom: '50%', height: `${(r.excessPoints / top) * 50}%` }
                    : { top: '50%', height: `${(-r.excessPoints / top) * 50}%`, background: 'transparent', border: '1.5px solid var(--text)' }}
                />
              </span>
              <span className="block font-mono text-caption tabular-nums text-content-primary">{pts(r.excessPoints)}</span>
            </>
          )}
        </li>
      ))}
    </ul>
  )
}
