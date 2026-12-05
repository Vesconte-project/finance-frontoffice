import { boardElement } from '@/lib/model-lab/board-elements'
import { cn } from '@/lib/utils'

export type PanelRow = Readonly<{ key: string; label: string; value: React.ReactNode; below?: React.ReactNode }>

/**
 * The run's side panel (round-3 RunReport "This run", RunSet "This set"): its facts as label
 * and value rows, then its actions and the past-data line. Plain served facts; a fact the run
 * does not serve carries its own "Being built" cell or missing mark in its value.
 */
export default function RunPanel({ title, rows, actions, element, className }: {
  title: string
  rows: readonly PanelRow[]
  actions?: React.ReactNode
  element: string
  className?: string
}) {
  return (
    <aside aria-label={title} className={cn('min-w-0 rounded-md border border-[var(--line)] bg-[var(--surface)] px-5 py-5', className)} data-run-panel="" {...boardElement(element)}>
      <h2 className="text-card-title text-content-primary">{title}</h2>
      <dl className="mt-3 divide-y divide-[var(--line)] border-t border-[var(--line)]">
        {rows.map((row) => (
          <div key={row.key} className="py-2.5" data-panel-row={row.key}>
            <div className="flex items-baseline justify-between gap-3">
              <dt className="shrink-0 text-body-sm text-content-secondary">{row.label}</dt>
              <dd className="min-w-0 text-right text-body-sm text-content-primary">{row.value}</dd>
            </div>
            {row.below ? <div className="mt-2">{row.below}</div> : null}
          </div>
        ))}
      </dl>
      {actions ? <div className="mt-5 flex flex-col gap-2">{actions}</div> : null}
      <p className="mt-4 text-caption text-content-muted">Past data. Not advice.</p>
    </aside>
  )
}

/** A row of ticker chips under a fact, as on the board. */
export function TickerChips({ tickers }: { tickers: readonly string[] }) {
  return (
    <ul aria-label="Stocks" className="flex flex-wrap gap-1.5" data-ticker-chips="">
      {tickers.map((t) => (
        <li key={t} className="rounded-[3px] border border-[var(--line)] px-1.5 py-0.5 font-mono text-[12px] text-content-primary">{t}</li>
      ))}
    </ul>
  )
}
