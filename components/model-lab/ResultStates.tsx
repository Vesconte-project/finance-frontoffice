import Link from 'next/link'
import StatePrompt from '@/components/ui/StatePrompt'
import { buttonClass } from '@/components/ui/Button'
import MissingValue from '@/components/ui/MissingValue'
import type { ModelLabError, TestResults, Unit } from '@/lib/model-lab/contract'
import { outlivesResults } from '@/lib/model-lab/holdout-step'
import { keptVariantId, reasonText, reasonWord } from '@/lib/model-lab/results'
import Problem from './Problem'
import OfferDelete from './OfferDelete'
import HoldOut, { RESULTS_REMOVED_ID } from './run/HoldOut'
import { labHref } from '@/lib/model-lab/ia'

const BACK = { href: labHref.home(), label: 'All theses' } as const

/** Retention removed the results: the settings that were tested stay beside the state, and so does a hold-out that was opened, or that still waits or runs. */
export function ExpiredResults({ results, unit, holdOut }: { results: TestResults; unit: Unit; holdOut: boolean }) {
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
      {holdOut && outlivesResults(results.holdOut) ? (
        <section className="rounded-md border border-[var(--line)] bg-[var(--surface)] p-5 lg:col-span-2" data-expired-holdout="">
          <HoldOut h={results.holdOut} runId={results.id} variantId={null} set={results.dimensions.length > 0} unit={unit} kept={false} canOpen={false} publicStart={null} claim={null} />
        </section>
      ) : null}
      <div id={RESULTS_REMOVED_ID} tabIndex={-1} className="grid min-w-0 focus:outline-none">
        <StatePrompt
          id="lab.results.expired"
          actions={(copy) => (
            <>
              <Link href={labHref.newRun(results.thesisId, { again: results.id })} className={buttonClass()} data-test-again="">{copy.primary}</Link>
              <Link href={labHref.thesis(results.thesisId)} className={buttonClass({ variant: 'secondary' })}>{copy.secondary}</Link>
              {/* The old runs the founder most wants gone: deleted from here, back to the thesis. */}
              <OfferDelete kind="run" id={results.id} after={labHref.thesis(results.thesisId)} models={keptVariantId(results) ? 1 : 0} />
            </>
          )}
        />
      </div>
      <section aria-labelledby="tested-settings" className="rounded-md border border-[var(--line)] bg-[var(--surface)] p-5">
        <h2 id="tested-settings" className="text-card-title text-content-primary">Settings tested</h2>
        {results.dimensions.length ? (
          <dl className="mt-3 space-y-2 text-body-sm">
            {results.dimensions.map((d) => (
              <div key={d.id}>
                <dt className="text-caption text-content-muted">{d.label}</dt>
                <dd className="flex flex-wrap gap-1 pt-0.5">{d.labels.map((l) => <span key={l} className="rounded-sm border border-[var(--line)] px-1.5 py-0.5 font-mono text-xs text-content-secondary">{l}</span>)}</dd>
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

/**
 * On this route a 409 means the run has not completed, not that something changed:
 * it has its own words. Every list leads here to a run that failed or was cancelled, so it can be
 * deleted from here too. Every other failure (verification, outage, not found) is the Lab's.
 */
export function ResultsNotShown({ id, error }: { id: string; error: ModelLabError }) {
  if (error.code !== 'conflict') return <Problem error={error} back={BACK} />
  return (
    <StatePrompt
      id="lab.results.not-completed"
      actions={(copy) => (
        <>
          <Link href={BACK.href} className={buttonClass({ variant: 'secondary' })}>{copy.primary}</Link>
          <OfferDelete kind="run" id={id} after={BACK.href} />
        </>
      )}
    />
  )
}
