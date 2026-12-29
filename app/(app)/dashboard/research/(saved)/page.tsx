import type { CSSProperties } from 'react'
import Link from 'next/link'
import { Link2 } from 'lucide-react'
import RetryButton from '@/components/ui/RetryButton'
import { buttonClass } from '@/components/ui/Button'
import CatalogPrompt from '@/components/dashboard/CatalogPrompt'
import HeaderSearchButton from '@/components/ui/HeaderSearchButton'
import PersonalHead from '@/components/dashboard/PersonalHead'
import { questionText } from '@/components/dashboard/research-links'
import { formatMoment } from '@/lib/format-date'
import styles from '@/components/dashboard/Personal.module.css'
import { getRecentAiResearchRuns, type AiResearchRun } from '@/lib/ai-research'
import { assistantReleased } from '@/lib/assistant/released'
import { getViewerUserId } from '@/lib/auth'
import { stateCopy } from '@/lib/state-copy'
import { leaveIfClosing } from '@/lib/surface-access'

export const metadata = { title: 'Saved research' }
export const dynamic = 'force-dynamic'

/** The most the saved-runs read returns in one page. */
const RUN_LIMIT = 20

/** A run that is not a finished answer says so beside its ticker. */
const RUN_STATUS: Record<Exclude<AiResearchRun['status'], 'completed'>, string> = {
  failed: 'Unfinished',
  started: 'Writing',
}

export default async function SavedResearchPage() {
  if (!(await getViewerUserId())) {
    const copy = stateCopy('research.saved.signed-out')
    return (
      <CatalogPrompt
        id="research.saved.signed-out"
        actions={
          <>
            <Link href="/sign-in?redirect_url=%2Fdashboard%2Fresearch" className={buttonClass()}>{copy.primary}</Link>
            <Link href="/sign-up?redirect_url=%2Fdashboard%2Fresearch" className={buttonClass({ variant: 'ghost' })}>{copy.secondary}</Link>
          </>
        }
      />
    )
  }

  let runs: AiResearchRun[]
  try {
    runs = await getRecentAiResearchRuns({ limit: RUN_LIMIT })
  } catch (error) {
    leaveIfClosing(error)
    return (
      <CatalogPrompt
        id="research.saved.failed"
        actions={<RetryButton variant="primary" analyticsId="saved_research_retry">{stateCopy('research.saved.failed').primary}</RetryButton>}
      />
    )
  }

  if (runs.length === 0) {
    return (
      <CatalogPrompt
        id="research.saved.empty"
        // It names the AI Research tab, which leaves once the assistant is released.
        described={!(await assistantReleased())}
        actions={<HeaderSearchButton>{stateCopy('research.saved.empty').primary}</HeaderSearchButton>}
      />
    )
  }

  return (
    <>
      <PersonalHead title="Saved research" count={runs.length} countName="research" />
      <div className={styles.runsFrame}>
        <ol className={styles.runs} data-saved-research="">
          {runs.map((run, index) => {
            const saved = formatMoment(run.createdAt)
            const sources = run.citations.length
            return (
              <li key={run.id} className={styles.run} style={{ '--i': index } as CSSProperties} data-run={run.id}>
                <time className={styles.when} dateTime={run.createdAt}>{saved ?? run.createdAt.slice(0, 10)}</time>
                <span className={styles.runTicker}>{run.ticker}</span>
                <Link href={`/dashboard/research/${run.id}`} className={styles.question}>
                  {questionText(run)}
                </Link>
                <span className={styles.runMeta}>
                  {run.status === 'completed' ? null : (
                    <span className={styles.runStatus} data-run-status={run.status}>{RUN_STATUS[run.status]}</span>
                  )}
                  {sources > 0 ? (
                    <span className={styles.sources} title={sources === 1 ? '1 source' : `${sources} sources`}>
                      <Link2 aria-hidden="true" size={14} strokeWidth={1.5} />
                      <span data-run-sources="">{sources}</span>
                      <span className="sr-only">{sources === 1 ? 'source' : 'sources'}</span>
                    </span>
                  ) : null}
                </span>
              </li>
            )
          })}
        </ol>
      </div>
    </>
  )
}
