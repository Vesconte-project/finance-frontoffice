import { FindingList } from '../composer/TestQuote'
import { storedWarnings } from '@/lib/model-lab/results'

/**
 * The warnings stored with a run (ENG-600), in the composer's finding list and with the
 * backend's own words: the survivorship notice (finance-backend #238) and any other `warn` the
 * quote gave before the run. Nothing is drawn when the receipt holds none.
 */
export default function RunWarnings({ receipt }: { receipt: unknown }) {
  const warnings = storedWarnings(receipt)
  if (warnings.length === 0) return null
  return (
    <div className="rounded-md border border-[var(--line)] bg-[var(--surface)] px-4 py-3 sm:px-5" data-run-warnings={warnings.length}>
      <FindingList findings={warnings} label="Run warnings" />
    </div>
  )
}
