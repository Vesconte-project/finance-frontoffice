import Link from 'next/link'
import { ArrowDown, ArrowRight } from 'lucide-react'
import type { CheckState, ThesisSummary } from '@/lib/model-lab/contract'
import { IDEAS } from '@/lib/model-lab/ideas'
import { PathKey, RowHeads, ThesisRow } from './ThesisList'
import { CheckMark, Tag } from './ui'
import { labHref } from '@/lib/model-lab/ia'

const PARTS = [
  { n: 1, part: 'recent winners', label: 'Which kind of stock' },
  { n: 2, part: 'my 6 stocks', label: 'Which stocks' },
  { n: 3, part: 'outperform the market', label: 'What you expect' },
  { n: 4, part: 'two weeks', label: 'How long' },
] as const

/** A made-up path, fixed: the same picture on every render. No ticker, no market data. */
const STEPS = 40
const EXAMPLE_PATH = {
  thesis: Array.from({ length: STEPS }, (_, i) => 1 + i * 0.0034 + Math.sin(i / 3.1) * 0.012 - (i > 22 && i < 29 ? 0.02 : 0)),
  benchmark: Array.from({ length: STEPS }, (_, i) => 1 + i * 0.0021 + Math.sin(i / 4.3 + 1) * 0.01),
}

/** The example row: the shape of what a test brings back, labelled as an example, with no stock named. */
const EXAMPLE: ThesisSummary = {
  id: 'example',
  statement: 'Recent winners among my 6 stocks outperform the market over two weeks',
  sentence: { who: 'momentum', universe: 'picks', does: 'outperform', benchmark: 'market', condition: 'any', horizons: [10], gains: [5], losses: [3] },
  assets: [],
  status: 'tested',
  checksHolding: 3,
  checksTotal: 5,
  testedAt: null,
  returnAfterCosts: 0.124,
  benchmarkReturn: 0.081,
  sparkline: EXAMPLE_PATH,
  sharedAt: null,
}

/** The five checks every test runs, with the example's states. */
const CHECKS: readonly (readonly [CheckState, string])[] = [
  ['holds', 'Still ahead after costs'],
  ['partly', 'Works in different periods'],
  ['holds', 'Survives small changes'],
  ['fails', 'Still working recently'],
  ['holds', 'Better than the obvious rule'],
]

/**
 * What a reader with no thesis sees: one example, drawn the way the list draws a
 * real thesis (the sentence, its checks, its path against the benchmark, its
 * return after costs), and four ideas to start from.
 */
export default function FirstUse() {
  return (
    <div className="space-y-6">
      <section aria-labelledby="example-heading" className="space-y-5 rounded-md border border-[var(--line)] bg-[var(--surface)] p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="example-heading" className="text-section-title text-content-primary">A thesis and its test</h2>
          <Tag>Example</Tag>
        </div>
        <div className="space-y-3">
          <p className="font-[var(--font-display)] text-[1.25rem] leading-[1.8] text-content-primary sm:text-[1.4rem]">
            I think{' '}
            {PARTS.map((e, i) => (
              <span key={e.n}>
                <span className="border-b-2 border-[var(--accent)] pb-px">{e.part}</span>
                <sup className="ml-0.5 font-mono text-[11px] text-[var(--accent)]">{e.n}</sup>
                {i === 0 ? ' among ' : i === 1 ? ' will ' : i === 2 ? ' over ' : '.'}
              </span>
            ))}
          </p>
          <ol className="flex flex-wrap gap-x-5 gap-y-1 text-caption text-content-secondary">
            {PARTS.map((e) => (
              <li key={e.n}>
                <span className="mr-1.5 font-mono text-[var(--accent)]">{e.n}</span>
                {e.label}
              </li>
            ))}
          </ol>
        </div>
        <p className="flex items-center gap-2 text-caption text-content-muted">
          <ArrowDown aria-hidden="true" className="h-3.5 w-3.5" />
          Tested on past prices, costs included
        </p>
        <div className="space-y-2">
          <div className="flex justify-end"><PathKey /></div>
          <RowHeads />
          <ThesisRow thesis={EXAMPLE} example />
        </div>
        <ul aria-label="The five checks" className="grid gap-x-5 gap-y-2 sm:grid-cols-2 lg:grid-cols-5">
          {CHECKS.map(([state, title]) => (
            <li key={title} className="flex items-center gap-2 text-body-sm text-content-primary">
              <CheckMark state={state} size="sm" />
              {title}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="ideas-heading" className="space-y-3">
        <h2 id="ideas-heading" className="text-section-title text-content-primary">Start from an idea</h2>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {IDEAS.map((idea) => (
            <li key={idea.key}>
              <Link
                href={labHref.newThesis({ idea: idea.key })}
                className="group flex h-full flex-col gap-1 rounded-md border border-[var(--line)] bg-[var(--surface)] p-4 hover:border-[var(--line-strong)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
              >
                <span className="flex items-center justify-between gap-2 text-card-title text-content-primary">
                  {idea.title}
                  <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0 text-content-muted group-hover:text-content-primary" />
                </span>
                <span className="text-body-sm text-content-muted">{idea.sub}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
