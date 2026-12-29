import MirrorBars from '@/components/charts/MirrorBars'
import type { OutcomeKey, ParamValue, TimeToOutcome, WinsLosses } from '@/lib/model-lab/contract'
import { OUTCOMES, timeToOutcomeView, winsLossesView } from '@/lib/model-lab/outcomes'
import { cn } from '@/lib/utils'

/*
 * The two blocks of a "Gain before loss" run (ENG-1061): what each stock did after each test
 * day (the gain first, the loss first, or neither), and after how many trading days. They say
 * what prices did, not what the model said, and the first block says so.
 */

/** Gain first, neither and loss first as one bar; `shares` in percent. The names and figures stand beside it. */
export function OutcomeBar({ shares, label, className }: { shares: Readonly<Record<OutcomeKey, number>>; label: string; className?: string }) {
  return (
    <span className={cn('flex h-[8px] gap-[2px]', className)} role="img" aria-label={label}>
      {OUTCOMES.map((o) => (shares[o.key] > 0 ? <span key={o.key} className="h-full min-w-px rounded-[2px]" style={{ width: `${shares[o.key]}%`, background: o.fill }} data-outcome-part={o.key} /> : null))}
    </span>
  )
}

/** "Wins and losses": the share of each answer over every stock and test day. */
export function WinsLossesView({ block, values }: { block: WinsLosses; values: Readonly<Record<string, ParamValue>> | null | undefined }) {
  const view = winsLossesView(block, values)
  return (
    <div className="space-y-4" data-wins-losses="">
      <p className="text-body-sm text-content-primary" data-outcome-headline="">{view.headline}</p>
      <OutcomeBar shares={{ gainFirst: view.parts[0].width, neither: view.parts[1].width, lossFirst: view.parts[2].width }} label={view.parts.map((p) => `${p.name} ${p.share}`).join(', ')} className="h-3" />
      <dl className="grid grid-cols-3 gap-3">
        {view.parts.map((p) => (
          <div key={p.key} className="min-w-0" data-outcome={p.key}>
            <dt className="flex items-center gap-1.5 text-caption text-content-secondary"><span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-[2px]" style={{ background: p.fill }} />{p.name}</dt>
            <dd className="mt-1 font-mono text-[18px] leading-6 tabular-nums text-content-primary">{p.share}</dd>
            <dd className="text-caption tabular-nums text-content-muted">{p.rows}</dd>
          </div>
        ))}
      </dl>
      <div className="space-y-1 text-caption text-content-muted">
        {view.rule ? <p data-outcome-rule="">{view.rule}</p> : null}
        <p>Each stock counts once on each test day, whatever the model said.</p>
        {view.waiting ? <p data-outcome-waiting="">{view.waiting}</p> : null}
      </div>
    </div>
  )
}

/** "Time to outcome": how many gains and losses came in each part of the days given, soonest at the top. */
export function TimeToOutcomeView({ block }: { block: TimeToOutcome }) {
  const view = timeToOutcomeView(block)
  return (
    <div className="space-y-4" data-time-to-outcome="">
      <p className="text-body-sm text-content-primary" data-outcome-headline="">{view.headline}</p>
      {view.rows.length ? (
        <MirrorBars
          ariaLabel="Trading days until the loss or the gain came"
          unit={{ kind: 'count' }}
          tone="price"
          rowsName="Days"
          series={[{ key: 'loss', name: 'Loss first', side: 'left' }, { key: 'gain', name: 'Gain first', side: 'right' }]}
          rows={view.rows.map((row) => ({ key: row.key, name: row.name, values: [row.loss, row.gain] }))}
        />
      ) : null}
      {view.rest ? <p className="text-caption text-content-muted" data-outcome-rest="">{view.rest}</p> : null}
    </div>
  )
}
