import Link from 'next/link'
import Card from '@/components/ui/Card'
import RetryButton from '@/components/ui/RetryButton'
import { buttonClass } from '@/components/ui/Button'
import type { ModelLabError, TestResults } from '@/lib/model-lab/contract'
import { reasonText } from '@/lib/model-lab/results'
import Problem from './Problem'

const BACK = { href: '/models', label: 'All theses' } as const

/** Retention removed the results: the settings of the test remain, its numbers do not. */
export function ExpiredResults({ results }: { results: TestResults }) {
  return (
    <Card padding="lg">
      <h2 className="text-section-title text-content-primary">These results have expired</h2>
      <p className="text-body mt-2 max-w-[60ch]">The numbers and series of this test can no longer be read.</p>
      {results.receipt === null ? (
        <p className="text-body-sm mt-2 max-w-[60ch] text-content-secondary">The cost receipt is not available. {reasonText(results.unavailable.receipt)}</p>
      ) : null}
      {results.dimensions.length ? (
        <dl className="mt-4 space-y-1 text-body-sm">
          {results.dimensions.map((d) => (
            <div key={d.id} className="flex flex-wrap gap-x-2">
              <dt className="text-content-muted">{d.label}:</dt>
              <dd className="text-content-primary">{d.labels.join(', ')}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      <div className="mt-4 flex flex-wrap gap-2">
        <Link href={`/models/new?thesis=${results.thesisId}`} className={buttonClass()}>Test again</Link>
        <Link href={`/models/theses/${results.thesisId}`} className={buttonClass({ variant: 'secondary' })}>Back to the thesis</Link>
      </div>
    </Card>
  )
}

/** What a failed read of test results means; a conflict or an outage here is not the general one. */
const COPY: Partial<Record<ModelLabError['code'], Readonly<{ title: string; text: string }>>> = {
  conflict: { title: 'No results for this test', text: 'The run has not completed. It may still be waiting or running, or it failed or was cancelled.' },
  unavailable: { title: 'Results are not available right now', text: 'The platform could not read the results of this test.' },
}

export function ResultsProblem({ error }: { error: ModelLabError }) {
  const copy = COPY[error.code]
  if (!copy) return <Problem error={error} back={BACK} />
  return (
    <Card role="alert" padding="lg" className="mt-6">
      <h2 className="text-section-title text-content-primary">{copy.title}</h2>
      <p className="text-body mt-2 max-w-[60ch]">{copy.text}</p>
      {error.retryAfter ? <p className="text-body-sm mt-1 text-content-muted">Try again in {error.retryAfter} seconds.</p> : null}
      <div className="mt-4 flex flex-wrap gap-2">
        <RetryButton variant="secondary">Try again</RetryButton>
        <Link href={BACK.href} className={buttonClass({ variant: 'secondary' })}>{BACK.label}</Link>
      </div>
    </Card>
  )
}
