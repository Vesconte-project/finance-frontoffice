import type { PanelSummary, PanelToday, TodayRow } from '@/lib/model-lab/contract'
import { CONDITION_LABELS } from '@/lib/model-lab/conditions'
import { cn } from '@/lib/utils'
import { CountDots } from '../alerts/marks'
import { Section, formatDate } from '../ui'
import { CONDITION_KEYS, FlagDot, FlagLegend, Meter, ModelNumber } from './PanelMarks'
import styles from './panel.module.css'

type Group = Readonly<{ key: string; label: string; rows: readonly TodayRow[] }>

/**
 * Agreement rule: the stocks that reach the agreement it needs, then the rest.
 * The other rules decide by exposure, so they split on it instead.
 */
function groups(panel: PanelSummary, rows: readonly TodayRow[]): readonly Group[] {
  const n = panel.members.length
  const reached = (r: TodayRow) => (panel.rule === 'agree' ? r.votes >= panel.agreementNeeded : r.exposure > 0)
  const order = (a: TodayRow, b: TodayRow) => b.votes - a.votes || Number(b.changed) - Number(a.changed) || a.ticker.localeCompare(b.ticker)
  const inside = rows.filter(reached).sort(order)
  const outside = rows.filter((r) => !reached(r)).sort(order)
  const [inLabel, outLabel] = panel.rule === 'agree' ? [`Reach ${panel.agreementNeeded} of ${n}`, `Below ${panel.agreementNeeded} of ${n}`] : ['Exposure above 0', 'No exposure']
  return [
    { key: 'in', label: inLabel, rows: inside },
    { key: 'out', label: outLabel, rows: outside },
  ].filter((g) => g.rows.length > 0)
}

/** Today: the conditions, then every stock with the models that flag it, its agreement against yesterday and its exposure. */
export default function TodayTab({ panel, today }: { panel: PanelSummary; today: PanelToday }) {
  const n = panel.members.length
  const changed = today.rows.filter((r) => r.changed).length
  const reachedCount = today.rows.filter((r) => (panel.rule === 'agree' ? r.votes >= panel.agreementNeeded : r.exposure > 0)).length
  const anyUnsuited = today.rows.some((r) => r.fits.some((f) => !f))
  const active = new Set(today.activeConditions)
  const sections = groups(panel, today.rows)

  return (
    <div className="space-y-6">
      <section aria-labelledby="today-band" className="grid gap-x-10 gap-y-5 rounded-md border border-[var(--line)] bg-[var(--surface)] p-4 sm:p-5 lg:grid-cols-[auto_minmax(0,1fr)]">
        <h3 id="today-band" className="sr-only">Today’s count</h3>
        <dl className="flex flex-wrap gap-x-8 gap-y-3">
          <div>
            <dt className="text-caption text-content-muted">{panel.rule === 'agree' ? `Reach ${panel.agreementNeeded} of ${n}` : 'Exposure above 0'}</dt>
            <dd className="mt-1 font-mono text-[1.75rem] leading-none tabular-nums text-content-primary md:text-[2rem]">
              {reachedCount}<span className="ml-1.5 font-sans text-body-sm text-content-muted">of {today.rows.length} stocks</span>
            </dd>
          </div>
          <div>
            <dt className="text-caption text-content-muted">Changed since yesterday</dt>
            <dd className="mt-1 font-mono text-[1.75rem] leading-none tabular-nums text-content-primary md:text-[2rem]">{changed}</dd>
          </div>
        </dl>
        <div className="grid min-w-0 gap-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-card-title text-content-primary">Today’s conditions</h3>
            <p className="text-caption text-content-muted">Data up to {formatDate(today.asOf)}</p>
          </div>
          <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-3">
            {today.conditions.map((c) => (
              <div key={c.label} className="min-w-0">
                <dt className="text-caption text-content-muted">{c.label}</dt>
                <dd className="text-body-sm text-content-primary"><span className="font-medium">{c.value}</span> <span className="text-content-muted">· {c.detail}</span></dd>
              </div>
            ))}
          </dl>
          <ul className={styles.chips} aria-label="Conditions the models are rated on">
            {CONDITION_KEYS.map((key) => (
              <li key={key} className={styles.chip} data-on={active.has(key) ? '' : undefined}>
                {CONDITION_LABELS[key]}
                <span className="sr-only">{active.has(key) ? ', today' : ', not today'}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <Section level={3} title="Stock by stock">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <caption className="sr-only">Each stock today: how many models agree against yesterday, the exposure, and which models flag it</caption>
            <thead>
              <tr className="border-b border-[var(--line)] text-caption text-content-muted">
                <th scope="col" className="sticky left-0 z-[1] bg-[var(--surface)] py-2 pr-1 font-medium sm:pr-2">Stock<span className="sm:hidden"> · exposure</span></th>
                <th scope="col" className="py-2 pr-1 align-bottom font-medium sm:pr-3">Agree</th>
                <th scope="col" className="hidden py-2 pr-4 align-bottom font-medium sm:table-cell">Exposure</th>
                {panel.members.map((m, i) => (
                  <th key={m.id} scope="col" className="px-0 py-2 text-center align-bottom font-medium md:max-w-28 md:px-2 md:text-left">
                    <span className="sr-only">{m.name}</span>
                    <span aria-hidden="true" className="inline-flex flex-col items-center gap-1 md:items-start">
                      <span className="hidden text-content-primary md:line-clamp-2">{m.name}</span>
                      <ModelNumber n={i + 1} size="sm" />
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            {sections.map((g) => (
              <tbody key={g.key}>
                <tr>
                  <th scope="rowgroup" colSpan={n + 3} className="pb-1 pt-4 text-left text-caption font-medium uppercase tracking-[0.12em] text-content-muted">
                    {g.label} <span className="font-mono normal-case tracking-normal">· {g.rows.length}</span>
                  </th>
                </tr>
                {g.rows.map((r) => (
                  <tr key={r.ticker} className="border-b border-[var(--line)] last:border-0" data-changed={r.changed ? '' : undefined}>
                    <th scope="row" className="sticky left-0 z-[1] bg-[var(--surface)] py-2.5 pr-1 font-mono sm:pr-2 text-sm font-medium text-content-primary">
                      {r.ticker}
                      {/* On a phone the exposure sits under the ticker, so four models fit without scrolling. */}
                      {/* The row header already names the ticker, so the exposure is not named after it again. */}
                      <span className="block font-normal sm:hidden"><Meter value={r.exposure} thin phoneValueOnly label="Exposure" /></span>
                    </th>
                    <td className="py-2.5 pr-1 sm:pr-3">
                      <CountDots before={{ count: r.previousVotes, of: n }} after={{ count: r.votes, of: n }} noun="models agree" />
                    </td>
                    <td className="hidden py-2.5 pr-4 sm:table-cell sm:w-40">
                      <Meter value={r.exposure} thin phoneValueOnly label={`${r.ticker} exposure`} />
                    </td>
                    {panel.members.map((m, i) => (
                      <td key={m.id} className="px-0 py-2.5 text-center md:px-2 md:text-left">
                        <FlagDot
                          flagged={Boolean(r.flagged[i])}
                          suited={r.fits[i] !== false}
                          label={`${m.name}: ${r.flagged[i] ? 'flags it' : 'does not flag it'}${r.fits[i] === false ? ', not suited to today' : ''}`}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            ))}
          </table>
        </div>
        <div className={cn('mt-4 grid gap-2 border-t border-[var(--line)] pt-3')}>
          <FlagLegend showUnsuited={anyUnsuited} />
          <p className="text-caption text-content-muted">A flag says which models agree today. It is not a prediction.</p>
        </div>
      </Section>
    </div>
  )
}
