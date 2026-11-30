import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import RetryButton from '@/components/ui/RetryButton'
import { buttonClass } from '@/components/ui/Button'
import CatalogPrompt from '@/components/dashboard/CatalogPrompt'
import { askAgainHref, questionText } from '@/components/dashboard/research-links'
import { formatMoment } from '@/components/dashboard/dates'
import styles from '@/components/dashboard/Personal.module.css'
import { getViewerUserId } from '@/lib/auth'
import { getAiResearchRunById, type AiResearchRun } from '@/lib/ai-research'
import { PlatformError } from '@/lib/platform-client'
import { stateCopy } from '@/lib/state-copy'

export const dynamic = 'force-dynamic'

function asRunId(value: string): string | null {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(value) ? value : null
}

/** A source as its site and the rest of its address, so a list of links reads. */
function sourceParts(url: string): { host: string; path: string } {
  try {
    const parsed = new URL(url)
    const path = `${parsed.pathname}${parsed.search}`.replace(/\/$/, '')
    return { host: parsed.hostname.replace(/^www\./, ''), path }
  } catch {
    return { host: url, path: '' }
  }
}

function paragraphs(text: string): string[] {
  return text.split(/\n{2,}/).map((part) => part.trim()).filter(Boolean)
}

/** The saved answer, or the catalog state of its block when there is none to read. */
function Answer({ run }: { run: AiResearchRun }) {
  if (run.status === 'failed') {
    return (
      <CatalogPrompt
        id="research.answer.unfinished"
        actions={<Link href={askAgainHref(run)} className={buttonClass({ size: 'sm' })}>{stateCopy('research.answer.unfinished').primary}</Link>}
      />
    )
  }
  if (!run.responseExcerpt) {
    if (run.status === 'started') {
      return (
        <CatalogPrompt
          id="research.answer.writing"
          actions={<RetryButton variant="primary" size="sm" analyticsId="saved_answer_check">{stateCopy('research.answer.writing').primary}</RetryButton>}
        />
      )
    }
    return (
      <CatalogPrompt
        id="research.answer.none"
        actions={<Link href={askAgainHref(run)} className={buttonClass({ size: 'sm' })}>{stateCopy('research.answer.none').primary}</Link>}
      />
    )
  }
  return (
    <div className={`reading-copy ${styles.answerText}`} data-run-answer="">
      {paragraphs(run.responseExcerpt).map((part, index) => <p key={index}>{part}</p>)}
    </div>
  )
}

export default async function SavedAnswerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const runId = asRunId(id)
  const userId = await getViewerUserId()
  if (!runId || !userId) notFound()

  let run: AiResearchRun
  try {
    run = await getAiResearchRunById({ runId })
  } catch (error) {
    if (error instanceof PlatformError && error.status === 404) notFound()
    const copy = stateCopy('research.answer.failed')
    return (
      <CatalogPrompt
        id="research.answer.failed"
        actions={
          <>
            <RetryButton variant="primary" analyticsId="saved_answer_retry">{copy.primary}</RetryButton>
            <Link href="/dashboard/research" className={buttonClass({ variant: 'ghost' })}>{copy.secondary}</Link>
          </>
        }
      />
    )
  }
  if (!run) notFound()

  const saved = formatMoment(run.createdAt)
  const model = [run.provider, run.model].filter(Boolean).join(' · ')
  const prompt = run.promptLabel && run.question && run.promptLabel !== run.question ? run.promptLabel : null
  const answered = run.status === 'completed' && Boolean(run.responseExcerpt)

  return (
    <article className={styles.detail}>
      <Link href="/dashboard/research" className={styles.back}>
        <ArrowLeft aria-hidden="true" size={16} strokeWidth={1.5} />
        Saved research
      </Link>
      <header className={styles.detailHead}>
        <p className={styles.detailMeta}>
          <Link prefetch={false} href={`/stocks/${encodeURIComponent(run.ticker)}`} className={styles.detailTicker}>{run.ticker}</Link>
          {saved ? <time dateTime={run.createdAt}>{saved}</time> : null}
        </p>
        <h1 className={styles.detailTitle}>{questionText(run)}</h1>
      </header>

      <div className={styles.detailBody}>
        <section className={styles.answer} aria-label="Answer">
          <Answer run={run} />
        </section>

        <aside className={styles.side} aria-label="Sources and model">
          <dl className={styles.facts}>
            {answered || run.citations.length ? (
            <div className={styles.fact}>
              <dt>Sources</dt>
              <dd>
                {run.citations.length ? (
                  <ol className={styles.sourceList} data-run-sources="">
                    {run.citations.map((url) => {
                      const { host, path } = sourceParts(url)
                      return (
                        <li key={url}>
                          <a href={url} target="_blank" rel="noopener noreferrer" className={styles.sourceLink}>
                            <span className={styles.sourceHost}>{host}</span>
                            {path ? <span className={styles.sourcePath}>{path}</span> : null}
                          </a>
                        </li>
                      )
                    })}
                  </ol>
                ) : (
                  <span className={styles.none}>None</span>
                )}
              </dd>
            </div>
            ) : null}
            {prompt ? (
              <div className={styles.fact}>
                <dt>Prompt</dt>
                <dd>{prompt}</dd>
              </div>
            ) : null}
            {model ? (
              <div className={styles.fact}>
                <dt>Model</dt>
                <dd className={styles.mono}>{model}</dd>
              </div>
            ) : null}
          </dl>
          <div className={styles.sideActions}>
            {answered ? <Link href={askAgainHref(run)} className={buttonClass({ size: 'sm' })}>Ask again</Link> : null}
            <Link prefetch={false} href={`/stocks/${encodeURIComponent(run.ticker)}`} className={buttonClass({ variant: 'secondary', size: 'sm' })}>
              Open {run.ticker}
            </Link>
          </div>
        </aside>
      </div>
    </article>
  )
}
