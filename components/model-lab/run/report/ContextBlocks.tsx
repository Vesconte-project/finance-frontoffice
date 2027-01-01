import ChoiceLink from '@/components/ui/ChoiceLink'
import MissingValue from '@/components/ui/MissingValue'
import { TableBase, TableBody, TableCell, TableHead, TableHeaderCell, TableRow, TableShell } from '@/components/ui/DataTable'
import type { NamedEpisodes, RegimeBlock, SeedVariance } from '@/lib/model-lab/contract'
import { formatDayRange } from '@/lib/format-date'
import { MISSING_REASON } from '@/lib/missing-value'
import { reasonText, reasonWord } from '@/lib/model-lab/results'
import { cashName, missingText, rateSentence, type RunView } from '@/lib/model-lab/run-view'
import { metricName } from '../Prediction'
import { signed } from '../../ui'
import { cn } from '@/lib/utils'

/*
 * The four run context blocks (FO-4): drawn only inside their own block of the report, in
 * ink, numbers in mono on a fixed baseline. A missing number is the dashed mark with its
 * reason (FV-19). Signed gains and losses carry their sign; red only for a loss.
 */

const tone = (x: number | null) => (x !== null && x < 0 ? 'text-[var(--down)]' : 'text-content-primary')

function Num({ value, unit, subject, reason }: { value: number | null; unit: '%' | ' pts'; subject: string; reason?: string }) {
  if (value === null) return <MissingValue reason={reason ? reasonWord(reason) : MISSING_REASON.notCalculated} detail={reason ? reasonText(reason) : null} subject={subject} />
  return <span className={cn('whitespace-nowrap font-mono tabular-nums', tone(value))}>{signed(value)}{unit}</span>
}

/** A fall is below zero, or none at all: never "+0.0%". */
const Fall = ({ value, subject, reason }: { value: number | null; subject: string; reason?: string }) => (value !== null && Math.abs(value) < 0.05 ? <span className="font-mono tabular-nums">0.0%</span> : <Num value={value} unit="%" subject={subject} reason={reason} />)

const COVERAGE_WORD = { covered: 'In this run', partly_covered: 'Partly in this run', not_covered: 'Before this run' } as const

/** Fixed market episodes: the run's return over each one it covers whole; the rest named with their coverage. */
export function EpisodeTable({ block, benchmark }: { block: NamedEpisodes; benchmark: string }) {
  return (
    <div className="space-y-2" data-named-episodes="">
      <p className="text-caption text-content-muted" data-episodes-covered="">{block.covered} of {block.episodes.length} in this run’s dates</p>
      <TableShell>
        <TableBase>
          <TableHead>
            <tr>
              <TableHeaderCell>Episode</TableHeaderCell>
              <TableHeaderCell>Dates</TableHeaderCell>
              <TableHeaderCell className="text-right">Run</TableHeaderCell>
              <TableHeaderCell className="text-right">{benchmark}</TableHeaderCell>
            </tr>
          </TableHead>
          <TableBody>
            {block.episodes.map((e, i) => (
              <TableRow key={e.id} index={i} hover={false}>
                <TableCell className="py-2"><span data-episode={e.id} data-coverage={e.coverage}>{e.name}</span></TableCell>
                <TableCell className="py-2 font-mono text-caption text-content-muted">{formatDayRange(e.start, e.end) ?? `${e.start} – ${e.end}`}</TableCell>
                {e.coverage === 'covered' ? (
                  <>
                    <TableCell className="py-2 text-right"><Num value={e.strategyReturn} unit="%" subject={`${e.name}, run`} /></TableCell>
                    <TableCell className="py-2 text-right"><Num value={e.benchmarkReturn} unit="%" subject={`${e.name}, ${benchmark}`} /></TableCell>
                  </>
                ) : (
                  <td colSpan={2} className="px-4 py-2 text-right text-caption text-content-muted">{COVERAGE_WORD[e.coverage]}</td>
                )}
              </TableRow>
            ))}
          </TableBody>
        </TableBase>
      </TableShell>
    </div>
  )
}

const REGIME_WORD = { high: 'Rough markets', low: 'Calm markets', missing: 'No label yet' } as const

/** The run's return in calm and rough markets, on the label known each day. */
export function RegimeRows({ block, benchmark }: { block: RegimeBlock; benchmark: string }) {
  return (
    <dl className="grid gap-x-8 gap-y-3 sm:grid-cols-3" data-regimes="">
      {block.regimes.filter((r) => r.days > 0).map((r) => (
        <div key={r.regime} className="min-w-0 space-y-1" data-regime={r.regime}>
          <dt className="text-caption text-content-muted">{REGIME_WORD[r.regime]} · <span className="font-mono">{r.days} days</span></dt>
          <dd className="flex flex-wrap items-baseline gap-x-3 text-body-sm">
            <Num value={r.netReturn} unit="%" subject={`${REGIME_WORD[r.regime]}, run`} />
            <span className="text-caption text-content-muted">{benchmark} <Num value={r.benchmarkReturn} unit="%" subject={`${REGIME_WORD[r.regime]}, ${benchmark}`} /></span>
          </dd>
        </div>
      ))}
    </dl>
  )
}

/**
 * "Compared with": the run, its official comparison first and named so, then the other funds, the one
 * the reader added and cash, all in the chosen money and over the same days. A name opens its line on
 * the chart. A comparison without figures says why in their place.
 */
export function ComparedWith({ view, hrefFor, onlyOfficial }: { view: RunView; hrefFor: (against: string | null) => string; /** The target is to beat it: no other comparison is offered. */ onlyOfficial: boolean }) {
  const { run, lines, official } = view
  if (!run) return null
  const rate = rateSentence(view)
  const declared = lines.find((line) => line.official) ?? null
  return (
    <div className="space-y-3" data-compared-with="">
      <TableShell>
        <TableBase>
          <TableHead>
            <tr>
              <TableHeaderCell className="max-sm:px-1.5 max-sm:text-[13px]">Name</TableHeaderCell>
              <TableHeaderCell className="text-right max-sm:px-1.5 max-sm:text-[13px]">Return</TableHeaderCell>
              <TableHeaderCell className="text-right max-sm:px-1.5 max-sm:text-[13px]">Run ahead by</TableHeaderCell>
              <TableHeaderCell className="text-right max-sm:px-1.5 max-sm:text-[13px]">Worst fall</TableHeaderCell>
            </tr>
          </TableHead>
          <TableBody>
            <TableRow index={0} hover={false}>
              <TableCell className="py-1.5 max-sm:px-1.5 max-sm:text-[13px]"><span className="font-medium" data-comparison="run">This run</span></TableCell>
              <TableCell className="py-1.5 text-right max-sm:px-1.5 max-sm:text-[13px]"><Num value={run.totalReturn} unit="%" subject="This run, return" /></TableCell>
              <TableCell className="py-1.5 max-sm:px-1.5 max-sm:text-[13px]"><span className="sr-only">The run itself</span></TableCell>
              <TableCell className="py-1.5 text-right max-sm:px-1.5 max-sm:text-[13px]"><Fall value={run.worstFall} subject="This run, worst fall" reason={run.unavailable.falls?.reason} /></TableCell>
            </TableRow>
            {lines.map((line, i) => {
              const id = line.symbol ?? 'cash'
              const name = line.kind === 'cash' ? cashName(view) : line.symbol!
              const marked = view.against === id && !line.official
              const label = (
                <span className="inline-flex flex-wrap items-center gap-x-2" data-comparison={id} data-official={line.official ? '' : undefined}>
                  {line.official || line.totalReturn === null ? <span className={line.kind === 'fund' ? 'font-mono' : undefined}>{name}</span> : (
                    <ChoiceLink chooses="against" href={hrefFor(marked ? null : id)} replace scroll={false} prefetch={false} className={cn('inline-flex min-h-6 items-center underline underline-offset-2', line.kind === 'fund' && 'font-mono')} aria-label={marked ? `Take ${name} off the chart` : `Show ${name} on the chart`} aria-current={marked ? 'true' : undefined} data-view-choice={id}>{name}</ChoiceLink>
                  )}
                  {line.official ? <span className="text-caption text-content-primary">Official comparison</span> : marked ? <span className="text-caption text-content-secondary">{line.totalReturn === null ? 'Added' : 'On the chart'}</span> : null}
                </span>
              )
              return (
                <TableRow key={id} index={i + 1} hover={false}>
                  <TableCell className="py-1.5 max-sm:px-1.5 max-sm:text-[13px]">{label}</TableCell>
                  {line.totalReturn === null ? (
                    <td colSpan={3} className="px-4 py-1.5 text-right text-caption text-content-secondary max-sm:px-1.5 max-sm:text-[13px]" data-comparison-why="">
                      {!line.unavailable ? reasonText(undefined) : line.unavailable.reason === 'currency_choice_needed' ? reasonWord(line.unavailable.reason) : missingText(line.unavailable)}
                      {marked ? <ChoiceLink chooses="against" href={hrefFor(null)} replace scroll={false} prefetch={false} className="ml-2 inline-flex min-h-6 items-center text-content-primary underline underline-offset-2" aria-label={`Remove ${name}`} data-view-choice="remove">Remove</ChoiceLink> : null}
                    </td>
                  ) : (
                    <>
                      <TableCell className="py-1.5 text-right max-sm:px-1.5 max-sm:text-[13px]"><Num value={line.totalReturn} unit="%" subject={`${name}, return`} /></TableCell>
                      <TableCell className="py-1.5 text-right max-sm:px-1.5 max-sm:text-[13px]"><Num value={line.excessPoints} unit=" pts" subject={`Ahead of ${name}`} reason={line.unavailable?.reason} /></TableCell>
                      <TableCell className="py-1.5 text-right max-sm:px-1.5 max-sm:text-[13px]"><Fall value={line.worstFall} subject={`${name}, worst fall`} /></TableCell>
                    </>
                  )}
                </TableRow>
              )
            })}
          </TableBody>
        </TableBase>
      </TableShell>
      {lines.some((line) => line.unavailable?.reason === 'currency_choice_needed') ? <p className="text-caption text-content-primary" data-choose-currency="">{reasonText('currency_choice_needed')}</p> : null}
      <p className="text-caption text-content-secondary" data-comparison-rule="">
        {declared ? `Checks, keeping and the hold-out always use ${declared.symbol}, the official comparison.` : 'This test declared no official comparison.'}
        {onlyOfficial && declared ? ` This model learned to beat ${declared.symbol}. Another comparison needs a new test.` : null}
      </p>
      {rate ? <p className="text-caption text-content-secondary" data-bank-rate="">{rate}{view.idleMoney.rate?.attribution ? ` ${view.idleMoney.rate.attribution}` : null}</p> : null}
      <details className="text-caption text-content-secondary" data-comparison-how="">
        <summary className="inline-flex min-h-6 cursor-pointer items-center text-content-primary underline underline-offset-2">How it is counted</summary>
        <ul className="mt-1 list-disc space-y-1 pl-4">
          <li>Every line covers the run’s own days, in the same currency.</li>
          <li>{official?.returnBasis === 'total_return' ? 'Returns include dividends.' : 'Returns are of the price alone, without dividends.'}</li>
          <li>The run is after costs. The other lines have none.</li>
          <li><span className="font-mono">{run.idleMoney.averagePercent.toFixed(1)}%</span> of the money was idle on an average day.{run.idleMoney.addsPoints !== 0 ? <> Its interest changed the return by <span className="font-mono">{signed(run.idleMoney.addsPoints, 2)} pts</span>.</> : null}</li>
          {view.lines.filter((line) => line.quotedIn && view.currency && line.quotedIn !== view.currency).length ? <li>Prices in another currency are changed at each day’s exchange rate.</li> : null}
        </ul>
      </details>
    </div>
  )
}

/** The run refitted with other seeds: each seed's score, the spread, and seeds that did not run. */
export function SeedRows({ block }: { block: SeedVariance }) {
  const spread = block.summary[0] ?? null
  return (
    <div className="space-y-2" data-seed-variance="">
      <p className="text-caption text-content-muted" data-seeds-completed="">{block.completed} of {block.n} seeds finished</p>
      {spread ? (
        <p className="text-body-sm" data-seed-spread="">
          <span className="text-content-muted">{metricName(spread.metricName)} </span>
          {spread.min !== null && spread.max !== null ? <span className="font-mono tabular-nums">{spread.min.toFixed(3)} to {spread.max.toFixed(3)}</span> : <MissingValue reason={MISSING_REASON.notCalculated} subject="Seed spread" />}
          {spread.runValue !== null ? <span className="text-content-muted"> · this run <span className="font-mono">{spread.runValue.toFixed(3)}</span></span> : null}
        </p>
      ) : null}
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-caption" data-seed-list="">
        {block.seeds.map((s, i) => (
          <li key={`${s.seed ?? 'none'}:${i}`} className="inline-flex items-center gap-1.5" data-seed={s.seed ?? 'unseeded'} data-seed-status={s.status}>
            <span className="font-mono text-content-primary">{s.seed ?? 'unseeded'}{s.runSeed ? ' · run' : ''}</span>
            {s.status === 'ok' ? null : <MissingValue variant="label" reason={s.status === 'skipped' ? MISSING_REASON.notTested : MISSING_REASON.notCalculated} detail={s.status === 'skipped' ? 'Stopped at the time budget.' : 'This seed failed.'} subject={`Seed ${s.seed ?? ''}`} />}
          </li>
        ))}
      </ul>
    </div>
  )
}
