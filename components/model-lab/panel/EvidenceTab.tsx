import type { HeldOutRow, PanelEvidence, PanelSummary } from '@/lib/model-lab/contract'
import { plainNumber, signedNumber, signedPercent } from '@/lib/model-lab/conditions'
import { formatDayRange } from '@/lib/format-date'
import MissingValue from '@/components/ui/MissingValue'
import { CountDots } from '../alerts/marks'
import EquityChart from '../EquityChart'
import { Section, formatDate } from '../ui'
import { Meter, ModelNumber, SignedBar, SizeBar } from './PanelMarks'
import styles from './panel.module.css'

const NOT_ENOUGH = 'Not enough days'
/** One slope row, in step with `.slopeCol` in panel.module.css. */
const ROW = 56

/** The model's number on this panel, found by name (evidence rows carry names, not member ids). */
function numberOf(panel: PanelSummary, name: string): number | null {
  const at = panel.members.findIndex((m) => m.name === name)
  return at < 0 ? null : at + 1
}

function Name({ panel, name, lead }: { panel: PanelSummary; name: string; lead?: boolean }) {
  const n = lead ? null : numberOf(panel, name)
  return (
    <span className={styles.barName}>
      {n ? <ModelNumber n={n} size="sm" /> : null}
      <span className="min-w-0">{name}</span>
    </span>
  )
}

/** Place on the picking period → place afterwards, one line per entry, returns written at both ends. */
function Slope({ panel, heldOut }: { panel: PanelSummary; heldOut: PanelEvidence['heldOut'] }) {
  const rows = heldOut.rows
  const count = rows.length
  const left = [...rows].sort((a, b) => a.chosenOnPlace - b.chosenOnPlace)
  const right = [...rows].sort((a, b) => a.heldOutPlace - b.heldOutPlace)
  const y = (place: number) => (Math.min(Math.max(place, 1), count) - 0.5) * ROW
  const label = (r: HeldOutRow, side: 'left' | 'right') => {
    const n = r.isPanel ? null : numberOf(panel, r.name)
    return (
      <div key={r.name} className={styles.slopeLabel} data-side={side} data-lead={r.isPanel ? '' : undefined}>
        <span className={styles.place}>{side === 'left' ? r.chosenOnPlace : r.heldOutPlace}</span>
        <span>
          <span className="inline-flex items-center gap-1.5">
            {side === 'left' && n ? <ModelNumber n={n} size="sm" /> : null}
            <span className={n ? 'hidden sm:inline' : undefined}>{r.name}</span>
            {side === 'right' && n ? <ModelNumber n={n} size="sm" /> : null}
          </span>
          <small>{side === 'left' ? signedPercent(r.chosenOnReturn) : signedPercent(r.heldOutReturn)}</small>
          {side === 'right' ? <small>worst {signedPercent(r.heldOutWorstFall)}</small> : null}
        </span>
      </div>
    )
  }
  return (
    <figure className="m-0">
      <div className={styles.slope} aria-hidden="true">
        <p className={styles.slopeHead} data-side="left"><strong>Picked on</strong>{formatDayRange(heldOut.chosenOnFrom, heldOut.chosenOnTo)}</p>
        <span />
        <p className={styles.slopeHead}><strong>Afterwards</strong>{heldOut.days} days from {formatDate(heldOut.chosenOnTo)}</p>
        <div className={styles.slopeCol}>{left.map((r) => label(r, 'left'))}</div>
        <svg className={styles.slopeLines} viewBox={`0 0 100 ${count * ROW}`} preserveAspectRatio="none" style={{ height: count * ROW }}>
          {[...rows].sort((a, b) => Number(a.isPanel) - Number(b.isPanel)).map((r) => (
            <g key={r.name}>
              <line x1="0" x2="100" y1={y(r.chosenOnPlace)} y2={y(r.heldOutPlace)} stroke={r.isPanel ? 'var(--text)' : 'var(--line-strong)'} strokeWidth={r.isPanel ? 2.25 : 1.25} vectorEffect="non-scaling-stroke" />
            </g>
          ))}
        </svg>
        <div className={styles.slopeCol}>{right.map((r) => label(r, 'right'))}</div>
      </div>
      {/* Phones only (the table below carries the same values for screen readers). */}
      <ol className={styles.slopeList} aria-hidden="true">
        {left.map((r) => {
          const n = r.isPanel ? null : numberOf(panel, r.name)
          return (
            <li key={r.name} data-lead={r.isPanel ? '' : undefined}>
              <span className="inline-flex min-w-0 items-center gap-1.5">{n ? <ModelNumber n={n} size="sm" /> : null}<span className="truncate">{r.name}</span></span>
              <span className="font-mono text-[11px] tabular-nums text-content-muted">{r.chosenOnPlace} → {r.heldOutPlace}</span>
              <small>{signedPercent(r.chosenOnReturn)} → {signedPercent(r.heldOutReturn)} · worst {signedPercent(r.heldOutWorstFall)}</small>
            </li>
          )
        })}
      </ol>
      <table className="sr-only">
        <caption>Place and return on the period the models were picked on, and on the days after</caption>
        <thead><tr><th scope="col">Entry</th><th scope="col">Place then</th><th scope="col">Return then</th><th scope="col">Place afterwards</th><th scope="col">Return afterwards</th><th scope="col">Worst fall afterwards</th></tr></thead>
        <tbody>
          {left.map((r) => (
            <tr key={r.name}><th scope="row">{r.name}</th><td>{r.chosenOnPlace} of {count}</td><td>{signedPercent(r.chosenOnReturn)}</td><td>{r.heldOutPlace} of {count}</td><td>{signedPercent(r.heldOutReturn)}</td><td>{signedPercent(r.heldOutWorstFall)}</td></tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
}

/** Evidence: the panel against its best single model and the benchmark, on every day and on the days it was not chosen on. */
export default function EvidenceTab({ panel, evidence }: { panel: PanelSummary; evidence: PanelEvidence }) {
  const { series, rows, heldOut, agreement, conditions, fit, correlations } = evidence
  const n = panel.members.length
  const period = series.dates.length ? formatDayRange(series.dates[0], series.dates[series.dates.length - 1]) : null
  const maxReturn = Math.max(0.0001, ...rows.map((r) => Math.abs(r.returnAfterCosts)))
  const maxFall = Math.max(0.0001, ...rows.map((r) => Math.abs(r.worstFall)))
  const maxChanges = Math.max(1, ...rows.map((r) => r.positionChanges))
  const maxDays = Math.max(1, ...agreement.map((b) => b.days))
  const maxMove = Math.max(0.0001, ...agreement.map((b) => Math.abs(b.averageMove ?? 0)))
  const fitNames = ['Panel', ...fit.models.map((m) => m.name)]
  const maxFit = Math.max(0.01, ...fit.panel.map(Math.abs), ...fit.models.flatMap((m) => m.pointsPerMonth.map(Math.abs)))
  const memberNames = fit.models.map((m) => m.name)
  const pairs = correlations
    .flatMap((row, i) => row.map((r, j) => ({ i, j, r })).filter((p) => p.j > p.i))
    .sort((a, b) => b.r - a.r)

  return (
    <div className="space-y-6">
      <Section level={3} title="The panel against its parts" aside={period ?? undefined}>
        <EquityChart
          dates={series.dates}
          label="Panel, best single model and benchmark"
          items={[
            { name: 'Panel', series: series.panel, color: 'var(--text)' },
            { name: 'Best single model', series: series.best, color: 'var(--accent)', dash: '2 3' },
            { name: 'Benchmark', series: series.benchmark, color: 'var(--text-muted)', dash: '4 3' },
          ]}
        />
        <div className={`${styles.barTable} mt-6`} style={{ ['--cols' as never]: 4, ['--narrow-cols' as never]: 2 }}>
          <div className={styles.barHead} aria-hidden="true">
            <span />
            <span>Return after costs</span>
            <span>Worst fall</span>
            <span>Invested</span>
            <span>Position changes</span>
          </div>
          <ul aria-label="Return and risk for the panel and each model">
            {rows.map((r, i) => (
              <li key={r.name} className={styles.barRow} data-lead={i === 0 && r.name === 'Panel' ? '' : undefined}>
                <Name panel={panel} name={r.name} lead={r.name === 'Panel'} />
                <span data-cell="Return after costs"><SignedBar value={r.returnAfterCosts} max={maxReturn} text={signedPercent(r.returnAfterCosts)} label={`${r.name}, return after costs`} /></span>
                <span data-cell="Worst fall"><SizeBar value={Math.abs(r.worstFall)} max={maxFall} text={signedPercent(r.worstFall)} label={`${r.name}, worst fall`} /></span>
                <span data-cell="Invested"><Meter value={r.invested} label={`${r.name}, invested`} /></span>
                <span data-cell="Position changes"><SizeBar value={r.positionChanges} max={maxChanges} text={String(r.positionChanges)} label={`${r.name}, position changes`} /></span>
              </li>
            ))}
          </ul>
        </div>
      </Section>

      <Section level={3} title="On days it was not chosen on">
        <Slope panel={panel} heldOut={heldOut} />
        <dl className="mt-5 grid gap-2 border-t border-[var(--line)] pt-4 sm:grid-cols-[minmax(0,1fr)_16rem] sm:items-center">
          <dt className="text-body-sm text-content-primary">After enough models agreed, higher 5 days later <span className="text-content-muted">· {heldOut.agreementDays} days</span></dt>
          <dd>{heldOut.agreementHitRate === null ? <MissingValue variant="label" reason={NOT_ENOUGH} subject="Higher 5 days later" /> : <Meter value={heldOut.agreementHitRate} label="Higher 5 days later" />}</dd>
        </dl>
      </Section>

      <Section level={3} title="What happened as more models agreed" aside="Market move 5 days later">
        <div className={styles.barTable} style={{ ['--cols' as never]: 3 }}>
          <div className={styles.barHead} aria-hidden="true">
            <span>Models agreeing</span>
            <span>Days</span>
            <span>Average move</span>
            <span>Higher</span>
          </div>
          <ul aria-label="Days, average move and share higher 5 days later, by number of models agreeing">
            {agreement.map((b) => (
              <li key={b.votes} className={styles.barRow}>
                <span className={styles.barName}><CountDots before={null} after={{ count: b.votes, of: n }} noun="models agree" /></span>
                <span data-cell="Days"><SizeBar value={b.days} max={maxDays} text={String(b.days)} label={`${b.votes} agreeing, days`} /></span>
                <span data-cell="Average move">{b.averageMove === null ? <MissingValue variant="label" reason={NOT_ENOUGH} subject="Average move" /> : <SignedBar value={b.averageMove} max={maxMove} text={signedPercent(b.averageMove)} label={`${b.votes} agreeing, average move`} />}</span>
                <span data-cell="Higher">{b.hitRate === null ? <MissingValue variant="label" reason={NOT_ENOUGH} subject="Higher 5 days later" /> : <Meter value={b.hitRate} label={`${b.votes} agreeing, higher 5 days later`} />}</span>
              </li>
            ))}
          </ul>
        </div>
      </Section>

      <Section level={3} title="Who earned what, by condition" aside="Points per month while the condition held">
        <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
          {conditions.map((c, i) => (
            <div key={c.key} className="min-w-0">
              <h4 className="text-body-sm font-medium text-content-primary">{c.label} <span className="font-normal text-content-muted">· {c.days} days</span></h4>
              <ul className="mt-2 grid gap-1.5" aria-label={`${c.label}, points per month`}>
                {[fit.panel[i], ...fit.models.map((m) => m.pointsPerMonth[i])].map((v, j) => (
                  <li key={j} className="grid grid-cols-[4.5rem_minmax(0,1fr)] items-center gap-2">
                    <span className="flex items-center gap-1.5 text-caption text-content-primary">
                      {j === 0 ? <span className="font-medium">Panel</span> : <><ModelNumber n={numberOf(panel, fitNames[j]) ?? j} size="sm" /><span className="sr-only">{fitNames[j]}</span></>}
                    </span>
                    {typeof v === 'number' ? <SignedBar value={v} max={maxFit} text={signedNumber(v)} label={`${fitNames[j]}, ${c.label}`} /> : <MissingValue reason="Not known" subject={fitNames[j]} />}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Section>

      <Section level={3} title="How independent the models are">
        <div className="grid gap-x-10 gap-y-6 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
          <div>
            <p className="text-body-sm text-content-primary">{n} models count as about <span className="font-mono tabular-nums">{evidence.independentOpinions.toFixed(1)}</span> independent opinions</p>
            <div className="mt-3" role="img" aria-label={`About ${evidence.independentOpinions.toFixed(1)} independent opinions out of ${n} models`}>
              <div className={styles.opinions} style={{ ['--n' as never]: n }} aria-hidden="true">
                {Array.from({ length: n }, (_, k) => <span key={k} />)}
                <i style={{ width: `calc(${Math.min(1, evidence.independentOpinions / n) * 100}% - 4px)` }} />
              </div>
              <div className={styles.opinionScale} style={{ ['--n' as never]: n }} aria-hidden="true">
                {Array.from({ length: n }, (_, k) => <span key={k}>{k + 1}</span>)}
              </div>
            </div>
            <p className="mt-3 text-caption text-content-muted">Models that move together count once, not twice.</p>
          </div>
          <div className="min-w-0">
            <p className="mb-2 text-caption text-content-muted">Correlation of positions, each pair, −1 to 1</p>
            <ul className="grid gap-1.5" aria-label="Correlation of positions between each pair of models">
              {pairs.map(({ i, j, r }) => (
                <li key={`${i}-${j}`} className="grid grid-cols-[minmax(0,1fr)_minmax(7rem,12rem)] items-center gap-3">
                  <span className="flex min-w-0 items-center gap-1.5 text-caption text-content-primary">
                    <ModelNumber n={numberOf(panel, memberNames[i]) ?? i + 1} size="sm" /><ModelNumber n={numberOf(panel, memberNames[j]) ?? j + 1} size="sm" />
                    <span className="hidden min-w-0 sm:inline">{memberNames[i]} · {memberNames[j]}</span>
                    <span className="sr-only sm:hidden">{memberNames[i]} and {memberNames[j]}</span>
                  </span>
                  <SignedBar value={r} max={1} text={plainNumber(r)} label={`${memberNames[i]} and ${memberNames[j]}`} tone="ink" />
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Section>
      <p className="text-caption text-content-muted">This shows what happened in past data. It is not a forecast and it is not investment advice.</p>
    </div>
  )
}
