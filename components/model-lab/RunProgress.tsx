'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Check, Minus, X } from 'lucide-react'
import { buttonClass } from '@/components/ui/Button'
import StatePrompt from '@/components/ui/StatePrompt'
import { cn } from '@/lib/utils'
import { formatTime } from '@/lib/format-date'
import type { Run, Unit } from '@/lib/model-lab/contract'
import { labFetch } from '@/lib/model-lab/client'
import RetryDialog from '@/components/model-lab/thesis/RetryDialog'
import { CONTACT_EMAIL } from '@/components/marketing/site-config'
import type { StateId } from '@/lib/state-copy'
import { RUN, labHref } from '@/lib/model-lab/ia'
import { pollStop, pollTab, type PollStop } from '@/lib/model-lab/run-poll'
import { isSignalProgress } from '@/lib/model-lab/signal-view'
import { failedWhy } from '@/lib/model-lab/test-periods'
import LabPath from './LabPath'
import SessionEndedDialog from './SessionEndedDialog'
import SignInLink from './SignInLink'

const TERMINAL: ReadonlySet<Run['state']> = new Set(['completed', 'failed', 'cancelled'])
const HEADINGS: Readonly<Record<Run['state'], string>> = {
  queued: 'Waiting to start',
  running: `${RUN.title} in progress`,
  completed: `${RUN.title} finished`,
  failed: `${RUN.title} stopped`,
  cancelled: `${RUN.title} cancelled`,
}

type StageState = 'done' | 'now' | 'waiting' | 'failed' | 'stopped' | 'skipped' | 'later'
const STAGE_WORDS: Readonly<Record<StageState, string>> = { done: 'Done', now: 'In progress', waiting: 'Waiting', failed: 'Stopped here', stopped: 'Not run', skipped: 'Reused', later: 'Not started' }

function amount(value: number, unit: Unit): string {
  const text = value.toFixed(1)
  return `${text} ${text === '1.0' ? unit.one : unit.many}`
}

/** A stage's state in ink shapes: solid with a tick when done, a ring while running, solid with a cross where it stopped. */
function StageMark({ state }: { state: StageState }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'relative z-10 flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full border-[1.5px] bg-[var(--surface)]',
        state === 'done' && 'border-[var(--text)] bg-[var(--text)] text-[var(--surface)]',
        state === 'now' && 'border-[var(--accent)] text-[var(--accent)]',
        state === 'waiting' && 'border-dashed border-[var(--text-muted)]',
        state === 'failed' && 'border-[var(--text)] bg-[var(--text)] text-[var(--surface)]',
        state === 'skipped' && 'border-dashed border-[var(--line-strong)] text-content-muted',
        (state === 'later' || state === 'stopped') && 'border-[var(--line-strong)]'
      )}
    >
      {state === 'done' ? <Check className="h-3 w-3" strokeWidth={2.5} /> : state === 'failed' ? <X className="h-3 w-3" strokeWidth={2.5} /> : state === 'skipped' ? <Minus className="h-3 w-3" strokeWidth={2.5} /> : state === 'now' ? <i className="block h-2 w-2 rounded-full bg-[var(--accent)]" /> : null}
    </span>
  )
}

/** Follows one run until it ends. Progress is the platform's; this page never estimates it. `remove`: the action drawn once it failed or was cancelled. */
export default function RunProgress({ initial, remove }: { initial: Run; remove?: ReactNode }) {
  const router = useRouter()
  const [run, setRun] = useState<Run>(initial)
  // When the last read succeeded, whether the latest one failed, and whether the page stopped reading for it.
  const [readAt, setReadAt] = useState<string>(() => new Date().toISOString())
  const [stalled, setStalled] = useState(false)
  const [stopped, setStopped] = useState<PollStop | null>(null)
  const [cancelling, setCancelling] = useState(false)
  const [cancelFailed, setCancelFailed] = useState<'again' | 'signed-out' | null>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const id = initial.id
  const ended = TERMINAL.has(run.state)

  useEffect(() => {
    if (ended) return
    return pollTab({
      read: () => labFetch<Run>(`runs/${id}`),
      onRead: (next) => {
        setRun(next)
        setReadAt(new Date().toISOString())
        setStalled(false)
        setStopped(null)
      },
      onFail: (why) => {
        setStalled(true)
        // What stopped it stands until a read lands: the first read after the reader comes back can be refused once more.
        setStopped((now) => why ?? now)
        // Deleted, or no longer this account's to read: the page itself says which.
        if (why === 'gone') router.refresh()
      },
    })
  }, [id, ended, router])

  async function cancel() {
    if (cancelling) return
    setCancelling(true)
    try {
      setRun(await labFetch<Run>(`runs/${id}/cancel`, { method: 'POST' }))
      setReadAt(new Date().toISOString())
      // The result of the action is the page's new heading.
      requestAnimationFrame(() => headingRef.current?.focus())
    } catch (error) {
      // The test is still running and spending: say so right after the press.
      const why = pollStop(error)
      setCancelFailed(why === 'signed-out' ? why : 'again')
      if (why === 'gone') router.refresh()
    } finally {
      setCancelling(false)
    }
  }

  const changeHref = run.thesisId ? labHref.newRun(run.thesisId, { again: run.testId }) : labHref.newThesis()
  const thesisHref = run.thesisId ? labHref.thesis(run.thesisId) : null
  const outcome: StateId | null =
    run.state === 'failed' ? (run.failure?.refunded === false ? 'lab.run.failed-kept' : 'lab.run.failed') : run.state === 'cancelled' ? 'lab.run.cancelled' : null
  const stageOf = (index: number): StageState => {
    const stage = run.stages.find((s) => s.index === index)
    if (stage?.skipped) return 'skipped'
    if (run.state === 'completed' || index < run.currentStage) return 'done'
    if (index === run.currentStage) {
      if (run.state === 'running') return 'now'
      if (run.state === 'queued') return 'waiting'
      if (run.state === 'failed') return 'failed'
      return 'stopped'
    }
    return run.state === 'failed' || run.state === 'cancelled' ? 'stopped' : 'later'
  }
  const progress = Math.max(0, Math.min(100, Math.round(run.progress)))
  const signal = isSignalProgress(run)
  const whyFailed = run.state === 'failed' && run.failure ? failedWhy(run.failure) : null

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <LabPath steps={[...(thesisHref ? [{ label: run.statement, href: thesisHref }] : []), { label: RUN.title }]} />
      <header className="space-y-2">
        <h1 ref={headingRef} tabIndex={-1} className="text-page-title text-content-primary focus:outline-none">{HEADINGS[run.state]}</h1>
        <p className="font-[var(--font-display)] text-lg leading-snug text-content-primary">{run.statement}</p>
        <dl className="flex flex-wrap gap-x-8 gap-y-2 pt-1 text-caption">
          <div><dt className="text-content-muted">{RUN.title}</dt><dd className="text-content-primary" data-progress-kind="">{run.isSet ? (run.receipt ? `Set of ${run.receipt.variants} variants` : 'Set of variants') : signal ? 'Signal test' : `Single ${RUN.one}`}</dd></div>
          <div><dt className="text-content-muted">Cost</dt><dd className="font-mono text-content-primary">{amount(run.cost, run.unit)}</dd></div>
          {/* A signal test trains no model (decision 5 of ENG-339): it never claims one. */}
          <div><dt className="text-content-muted">Model</dt><dd className="text-content-primary" data-progress-model="">{signal ? 'None: a signal test trains no model' : run.reused ? `Reused from an earlier ${RUN.one}` : `Trained for this ${RUN.one}`}</dd></div>
        </dl>
      </header>

      {/* When the run has ended, its outcome and the way on come before the stages. */}
      {outcome ? (
        <StatePrompt
          id={outcome}
          params={{ name: amount(run.cost, run.unit) }}
          actions={(copy) => (
            <>
              <Link href={changeHref} className={buttonClass()}>{copy.primary}</Link>
              {outcome === 'lab.run.failed-kept' && copy.secondary ? (
                <a href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(`Model Lab run ${id}`)}`} className={buttonClass({ variant: 'secondary' })}>{copy.secondary}</a>
              ) : thesisHref && copy.secondary ? <Link href={thesisHref} className={buttonClass({ variant: 'secondary' })}>{copy.secondary}</Link> : null}
              {remove}
            </>
          )}
        />
      ) : null}

      {run.state === 'completed' ? (
        <div className="flex flex-wrap gap-2">
          {/* Single runs open their results too (finance-backend PR #129); a set opens on its set view. */}
          {run.resultTestId ? <Link href={labHref.run(run.resultTestId)} className={buttonClass()} data-open-results="">{run.isSet ? 'Compare the variants' : 'Open results'}</Link> : null}
          {thesisHref ? <Link href={thesisHref} className={buttonClass({ variant: run.resultTestId ? 'secondary' : 'primary' })}>Open thesis</Link> : null}
        </div>
      ) : null}

      <section aria-labelledby="run-progress" className="rounded-md border border-[var(--line)] bg-[var(--surface)] p-5">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="run-progress" className="text-card-title text-content-primary">Progress</h2>
          <span className="font-mono text-[1.25rem] tabular-nums text-content-primary">{progress}%</span>
        </div>
        <div
          role="progressbar"
          aria-label={`${RUN.title} progress`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress}
          className="mt-3 h-2 overflow-hidden rounded-[1px] bg-[var(--surface-soft)]"
        >
          <div className={cn('h-full', ended && run.state !== 'completed' ? 'bg-[var(--text-muted)]' : 'bg-[var(--accent)]')} style={{ width: `${progress}%` }} />
        </div>
        {stalled ? (
          <p role="status" className="mt-2 text-caption text-content-muted" data-run-stalled="">
            Progress as of <time dateTime={readAt} className="font-mono text-content-primary">{formatTime(readAt) ?? ''}</time> · {stopped === 'signed-out' ? <>your session ended. Sign in again to follow or cancel it. <SignInLink /></> : stopped === 'gone' ? 'this page can no longer read it. Reload to see where it stands.' : 'reading again'}
          </p>
        ) : null}

        <div className="relative mt-5">
        <span aria-hidden="true" className="absolute bottom-3 left-[10px] top-3 border-l border-[var(--line)]" />
        <ol className="relative space-y-4" aria-label="Stages">
          {run.stages.map((stage) => {
            const state = stageOf(stage.index)
            return (
              <li key={stage.index} className="relative flex gap-3" data-stage-state={state}>
                <StageMark state={state} />
                <div className="min-w-0 pt-0.5">
                  <p className="text-body-sm font-medium text-content-primary">
                    {stage.name}
                    <span className={cn('ml-2 text-caption font-normal', state === 'now' || state === 'failed' ? 'text-content-primary' : 'text-content-muted')}>{STAGE_WORDS[state]}</span>
                  </p>
                  {state === 'done' ? <p className="text-caption text-content-muted">{stage.detail}</p> : null}
                  {state === 'failed' && whyFailed ? <p className="text-caption text-content-secondary" data-failed-why="">{whyFailed}</p> : null}
                </div>
              </li>
            )
          })}
        </ol>
        </div>
      </section>

      {!ended ? (
        <div className="flex flex-wrap gap-2">
          <button ref={cancelRef} type="button" data-in-person="" onClick={cancel} aria-disabled={cancelling || undefined} className={cn(buttonClass({ variant: 'secondary' }), 'aria-disabled:opacity-50')}>
            {cancelling ? 'Cancelling…' : `Cancel ${RUN.one}`}
          </button>
        </div>
      ) : null}
      <RetryDialog open={cancelFailed === 'again'} state="lab.run.cancel-failed" onRetry={cancel} onClose={() => setCancelFailed(null)} returnFocusRef={cancelRef} />
      <SessionEndedDialog open={cancelFailed === 'signed-out'} state="lab.run.cancel-signed-out" onClose={() => setCancelFailed(null)} returnFocusRef={cancelRef} />
    </div>
  )
}
