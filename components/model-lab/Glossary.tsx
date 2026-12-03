export const GLOSSARY: readonly (readonly [string, string])[] = [
  ['Return after costs', 'What you would have made once trading costs and slippage are taken off.'],
  ['Price return', 'Measured on closing prices alone. Dividends are not added back.'],
  ['Total return', 'Measured on closing prices adjusted for splits and dividends, so dividends count.'],
  ['Run', 'One test of a thesis: fixed settings, one start, one receipt. A set is a run with several variants.'],
  ['Variant', 'One combination of settings inside a run.'],
  ['Worst fall', 'The biggest drop from a high point to the next low, over the run.'],
  ['Points, added daily', 'Each day’s gain or loss from the stock after costs, added up without compounding. They do not sum to the return after costs.'],
  ['Prices up to', 'The last price the run read. The period tested can end earlier: a day is scored only once its horizon of later prices exists.'],
  ['Points ahead', 'How many percentage points more, or less, than the benchmark it finished.'],
  ['Sharpe', 'Return for each unit of ups and downs. Higher means a smoother ride for the same gain.'],
  ['Gaining days', 'The share of held position-days that added to the result. It does not measure model accuracy.'],
  ['Market conditions', 'A label for the kind of market a day was in: calm, rising, falling, high volatility, choppy.'],
  ['Out of sample', 'Days the model never saw while it was learning or while the rule was being chosen.'],
  ['Benchmark', 'What the result is compared with, usually the whole market. Beating cash is not enough.'],
  ['Point in time', 'Using only what was publicly known on each simulated day, not figures published later.'],
  ['Survivorship', 'Leaving out companies that disappeared, which makes past results look better than they were.'],
  ['Rank IC', 'How well the scores put stocks in the order of what happened next. Zero means no relationship.'],
  ['Rank IC stability', 'Rank IC divided by how much it moves from day to day.'],
  ['Top minus bottom tenth', 'The average gap between the stocks scored highest and lowest, in basis points.'],
  ['Positive periods', 'Separate test periods in which the average rank IC was above zero.'],
  ['Held back', 'No period was kept aside, so the best variant here is not tested on unseen days.'],
  ['Not judged yet', 'Values only. Each test gets a pass mark once its threshold is fixed.'],
  ['Session', 'One row of a stock’s own prices. Session 0 is the row an input describes.'],
  ['Deflated Sharpe', 'How likely the true Sharpe is above what the best of these trials reaches by chance. From 0 to 1.'],
  ['Rank IC over time', 'How closely a stock’s input, day by day, lines up with its own later return. From −1 to 1; 0 means no relationship.'],
  ['Separate windows', 'Later returns that overlap count once: the distinct days divided by the horizon.'],
  ['Top minus bottom step', 'The average return after the highest tenth of the input, minus after the lowest tenth, in points.'],
  ['Step order', 'How closely the ten steps rise in order, from −1 (falling every step) to 1 (rising every step).'],
  ['Permutation p-value', 'How often shuffled scores do as well. Smaller means shuffling rarely matches it.'],
]

export function glossaryText(term: string): string {
  return GLOSSARY.find((g) => g[0] === term)?.[1] ?? ''
}

/** A term with its plain-words meaning, reachable by hover and by keyboard. */
export function Term({ children, term }: { children: React.ReactNode; term: string }) {
  const text = glossaryText(term)
  return (
    <span className="group relative inline-flex min-h-6 cursor-help items-center border-b border-dotted border-[var(--text-muted)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]" tabIndex={0} aria-label={`${term}: ${text}`}>
      {children}
      <span role="tooltip" aria-hidden="true" className="pointer-events-none absolute left-0 top-full z-30 mt-1 hidden w-64 max-w-[calc(100vw-2rem)] rounded-md bg-[var(--text)] px-3 py-2 text-caption font-normal normal-case leading-snug tracking-normal text-[var(--bg)] group-focus:block group-hover:block">
        {text}
      </span>
    </span>
  )
}

export default function Glossary() {
  return (
    <details className="rounded-md border border-[var(--line)] bg-[var(--surface)]">
      <summary className="cursor-pointer px-5 py-3 text-card-title text-content-primary focus-visible:outline-2 focus-visible:outline-[var(--accent)]">Glossary</summary>
      <dl className="grid gap-x-8 gap-y-3 px-5 pb-5 sm:grid-cols-2">
        {GLOSSARY.map(([term, text]) => (
          <div key={term}>
            <dt className="text-body-sm font-medium text-content-primary">{term}</dt>
            <dd className="text-body-sm text-content-muted">{text}</dd>
          </div>
        ))}
      </dl>
    </details>
  )
}
