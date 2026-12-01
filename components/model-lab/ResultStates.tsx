import Link from 'next/link'
import StatePrompt from '@/components/ui/StatePrompt'
import RetryButton from '@/components/ui/RetryButton'
import { buttonClass } from '@/components/ui/Button'
import MissingValue from '@/components/ui/MissingValue'
import type { ModelLabError, TestResults } from '@/lib/model-lab/contract'
import type { StateId } from '@/lib/state-copy'
import { reasonText, reasonWord } from '@/lib/model-lab/results'
import Problem from './Problem'

const BACK = { href: '/models', label: 'All theses' } as const

/** Retention removed the results: the settings that were tested stay beside the state. */
export function ExpiredResults({ results }: { results: TestResults }) {
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <StatePrompt
        id="lab.results.expired"
        actions={(copy) => (
          <>
            <Link href={`/models/new?thesis=${results.thesisId}`} className={buttonClass()}>{copy.primary}</Link>
            <Link href={`/models/theses/${results.thesisId}`} className={buttonClass({ variant: 'secondary' })}>{copy.secondary}</Link>
          </>
        )}
      />
      <section aria-labelledby="tested-settings" className="rounded-md border border-[var(--line)] bg-[var(--surface)] p-5">
        <h2 id="tested-settings" className="text-card-title text-content-primary">Settings tested</h2>
        {results.dimensions.length ? (
          <dl className="mt-3 space-y-2 text-body-sm">
            {results.dimensions.map((d) => (
              <div key={d.id}>
                <dt className="text-caption text-content-muted">{d.label}</dt>
                <dd className="flex flex-wrap gap-1 pt-0.5">{d.labels.map((l) => <span key={l} className="rounded-sm border border-[var(--line)] px-1.5 py-0.5 font-mono text-[11px] text-content-secondary">{l}</span>)}</dd>
              </div>
            ))}
          </dl>
        ) : null}
        {results.receipt === null ? (
          <p className="mt-4 flex flex-wrap items-center gap-2 text-caption text-content-muted">
            Receipt <MissingValue reason={reasonWord(results.unavailable.receipt)} subject="Receipt" variant="label" /> <span>{reasonText(results.unavailable.receipt)}</span>
          </p>
        ) : null}
      </section>
    </div>
  )
}

/** The results route's own failures: permanent, not finished, or not readable now. Anything else is the Lab's. */
const STATES: Partial<Record<ModelLabError['code'], StateId>> = {
  'failed-verification': 'lab.results.unverified',
  conflict: 'lab.results.not-completed',
  unavailable: 'lab.results.unavailable',
}

export function ResultsNotShown({ error }: { error: ModelLabError }) {
  const id = STATES[error.code]
  if (!id) return <Problem error={error} back={BACK} />
  return (
      <StatePrompt
        id={id}
        actions={(copy) =>
          id === 'lab.results.unavailable' ? (
            <>
              <RetryButton variant="primary" feedback={false} analyticsId="model-lab-results-retry">{copy.primary}</RetryButton>
              <Link href={BACK.href} className={buttonClass({ variant: 'secondary' })}>{copy.secondary}</Link>
            </>
          ) : (
            <Link href={BACK.href} className={buttonClass({ variant: 'secondary' })}>{copy.primary}</Link>
          )
        }
      />
  )
}
