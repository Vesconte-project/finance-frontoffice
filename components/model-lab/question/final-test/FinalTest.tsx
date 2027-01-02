'use client'

import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import { buttonClass } from '@/components/ui/Button'
import StatePrompt from '@/components/ui/StatePrompt'
import { newIdempotencyKey } from '@/lib/model-lab/client'
import { ModelLabError } from '@/lib/model-lab/contract'
import { QuestionError } from '@/lib/model-lab/question/api'
import { question } from '@/lib/model-lab/question/client'
import { runKey, type RunKey } from '@/lib/model-lab/question/draft'
import { finalBlocks, keptFrom, lookWords, luckComing } from '@/lib/model-lab/question/final-words'
import { count } from '@/lib/model-lab/question/numbers'
import type { Drawing, FinalTestProps, FinalTestRead, QuestionRun } from '@/lib/model-lab/question/types'
import { ASK_ERRORS, STOP_WORDS, failureWord, priceText, RUN_TEXT, rowWord, rowsText } from '@/lib/model-lab/question/words'
import { pollTab, type PollStop } from '@/lib/model-lab/run-poll'
import { cn } from '@/lib/utils'
import SignInLink from '../../SignInLink'
import LuckWait from '../answer/LuckWait'
import SaidAndCame from './SaidAndCame'
import styles from './FinalTest.module.css'

type Problem = Readonly<{ text: string; signIn: boolean }>
type Points = Readonly<{ state: 'none' | 'failed' }> | Readonly<{ state: 'read'; drawing: Drawing }>

const stopped = (why: PollStop): Problem => ({ text: why === 'signed-out' ? 'Your session ended.' : 'This final test is no longer here.', signIn: why === 'signed-out' })

/**
 * The final test, inside its part (pictures 15 and 16): what was kept and never judged, the button with its
 * price, and after it three results side by side. It reads where it stands itself: what a kept month showed
 * is never on the page before the person runs it.
 */
export default function FinalTest({ answer, coins }: FinalTestProps) {
  const router = useRouter()
  const testId = answer.test_id
  const version = answer.version?.number ?? 1
  const [test, setTest] = useState<FinalTestRead | null>(answer.final_test)
  const [run, setRun] = useState<QuestionRun | null>(null)
  const [cost, setCost] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<Problem | null>(null)
  const [said, setSaid] = useState('')
  const [points, setPoints] = useState<Points>({ state: 'none' })
  const [attempt, setAttempt] = useState(0)
  const key = useRef<RunKey | null>(null)
  const statusRef = useRef<HTMLParagraphElement>(null)
  const running = test?.state === 'running'
  const finished = test?.state === 'finished'

  const readAgain = useCallback(async () => setTest(await question.finalTest(testId, { version })), [testId, version])

  // The answer says how the final test stood when the page was read. Where it stands now has its own route.
  const kept = answer.final_test !== null && answer.final_test.state !== 'none_kept'
  useEffect(() => {
    if (kept) readAgain().catch(() => {})
  }, [kept, readAgain])

  const runId = test?.run_id ?? null
  useEffect(() => {
    if (!running || !runId) return
    return pollTab({
      read: () => question.run(runId),
      onRead: (next) => {
        setRun(next)
        if (next.state === 'queued' || next.state === 'running') return
        readAgain().then(() => { setSaid('The final test ended.'); router.refresh() }, () => {})
      },
      onFail: (why) => { if (why) setProblem(stopped(why)) },
    })
  }, [running, runId, readAgain, router])

  // The result comes before its luck: `LuckWait` reads again until the luck is there.
  const readLuck = useCallback(async () => {
    const next = await question.finalTest(testId, { version })
    setTest(next)
    if (!luckComing(next)) setSaid('The luck of the final test is counted.')
  }, [testId, version])
  const luckStopped = useCallback((why: PollStop) => setProblem(stopped(why)), [])

  useEffect(() => {
    if (!finished || answer.type === 'link' || answer.type === 'after') return
    let live = true
    question.drawing(testId, { version, part: 'apart' }).then((drawing) => { if (live) setPoints({ state: 'read', drawing }) }, () => { if (live) setPoints({ state: 'failed' }) })
    return () => { live = false }
  }, [finished, testId, version, answer.type, attempt])

  // The button that was pressed goes with its state: the focus goes to the words that say what came of it.
  const state = test?.state
  const drawn = useRef(state)
  useEffect(() => {
    if (drawn.current === state) return
    drawn.current = state
    if (!document.activeElement || document.activeElement === document.body) statusRef.current?.focus({ preventScroll: true })
  }, [state])

  if (!test) return <p className="text-body-sm text-content-secondary">Only its owner sees the final test.</p>
  if (test.state === 'none_kept') return <p className="max-w-[70ch] text-body-sm text-content-secondary">No months were kept apart in this run. Test again and keep some, and they can judge it later.</p>

  const rowIs = answer.period?.row_is ?? 'month'
  const price = test.price ? { amount: cost ?? test.price.amount, unit: test.price.unit } : null

  async function start() {
    if (busy || !price) return
    setBusy(true)
    setProblem(null)
    // The same press sent twice is one final test: a retry has the same key.
    key.current = runKey(key.current, `${testId}:${version}:${price.amount}`, newIdempotencyKey)
    try {
      const started = await question.runFinalTest(testId, { version, cost: price.amount }, key.current.key)
      key.current = null
      setRun(started)
      setTest((before) => (before ? { ...before, state: 'running', run_id: started.id } : before))
      setSaid('The final test started.')
      statusRef.current?.focus()
    } catch (error) {
      const reason = error instanceof ModelLabError ? error.reason : null
      const now = error instanceof QuestionError ? error.detail?.cost : null
      if (reason) key.current = null
      if (reason === 'price_not_confirmed' && typeof now === 'number') setCost(now)
      if (reason === 'already_running') readAgain().catch(() => {})
      setProblem({ text: (reason && ASK_ERRORS[reason]) || (error instanceof ModelLabError ? error.message : 'It did not start. Try again.'), signIn: error instanceof ModelLabError && error.code === 'unauthenticated' })
    } finally {
      setBusy(false)
    }
  }

  async function stop() {
    if (busy || !runId) return
    setBusy(true)
    setProblem(null)
    try {
      setRun(await question.cancel(runId))
      await readAgain()
      setSaid('The final test was stopped.')
    } catch (error) {
      setProblem({ text: error instanceof ModelLabError ? error.message : 'It did not stop. Try again.', signIn: false })
    } finally {
      setBusy(false)
    }
  }

  const short = coins && price && coins.remaining < price.amount
  const button = (label: string, quiet = false) => price ? (
    <button type="button" data-in-person="" onClick={() => void start()} aria-disabled={busy || undefined} aria-busy={busy || undefined} className={cn(buttonClass({ variant: quiet ? 'secondary' : 'primary' }), 'min-h-11 aria-disabled:opacity-60')} data-final-test-run="">
      {label} · {priceText(price)}
    </button>
  ) : null

  return (
    <div className="min-w-0" data-final-test={test.state}>
      <p ref={statusRef} tabIndex={-1} role="status" className="sr-only">{said}</p>
      {test.state === 'not_run' ? (
        <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4">
          <div className="min-w-0 max-w-[62ch] space-y-1">
            <p className="text-lg font-medium text-content-primary">{rowsText(test.rows ?? 0, rowIs)} it has not been judged on</p>
            <p className="text-body-sm text-content-secondary">
              {keptFrom(test) ? `From ${keptFrom(test)}. ` : ''}{count(test.can_be_judged ?? 0)} of them can be judged today{test.in_neither ? `, ${rowsText(test.in_neither, rowIs)} are in neither part` : ''}. You have looked at these {rowWord(rowIs, 2)} {lookWords(test.looks ?? 0)}.{' '}
              {test.looks ? `The next look counts as ${count(test.looks + 1)}.` : 'The first look counts as 1.'}
              {test.seen_before?.rows ? ` You saw ${count(test.seen_before.rows)} of the ${count(test.seen_before.of)} in another result.` : ''}
            </p>
          </div>
          <div className="space-y-1.5 text-left sm:text-right">
            {button('Run the final test')}
            <p className="text-caption text-content-muted">{test.price?.provisional ? 'An example price. ' : ''}No limit on how often.</p>
          </div>
        </div>
      ) : null}
      {test.state === 'running' ? (
        <div className="flex flex-wrap items-center justify-between gap-4" data-final-test-running="">
          <div className="space-y-1">
            <p className="text-lg font-medium text-content-primary">{run?.state === 'queued' ? 'The final test waits' : 'The final test runs'}</p>
            <p className="text-body-sm text-content-secondary">
              {run?.queue ? (run.queue.before === 0 ? RUN_TEXT.nextSays : `${count(run.queue.before)} ${run.queue.before === 1 ? 'run' : 'runs'} before it.`) : run?.stages[run.current_stage]?.detail ? `${run.stages[run.current_stage].detail}.` : 'You can leave this page. It goes on.'}
            </p>
          </div>
          <button type="button" data-in-person="" onClick={() => void stop()} aria-disabled={busy || undefined} className={cn(buttonClass({ variant: 'secondary' }), 'min-h-11')}>Stop it</button>
        </div>
      ) : null}
      {test.state === 'failed' || test.state === 'stopped' ? (
        <StatePrompt
          compact
          id={test.state === 'failed' ? 'lab.question.final-failed' : 'lab.question.final-stopped'}
          params={{ name: `${test.stop ? STOP_WORDS[test.stop.code](test.stop) : failureWord(test.failure?.code ?? '')} It is not a look${test.failure?.refunded === false ? '.' : ', and its price came back.'}` }}
          actions={(copy) => button(copy.primary, true)}
        />
      ) : null}
      {finished ? (
        <>
          <div className={styles.blocks}>
            {finalBlocks(test, answer.type, rowIs).map((b) => (
              <section key={b.title}>
                <h4 className="text-label-md font-medium text-content-primary">{b.title}</h4>
                <p className={styles.number}>{b.number}{b.unit ? <small> {b.unit}</small> : null}</p>
                <p className="mt-0.5 text-body-sm text-content-secondary">{b.says}</p>
              </section>
            ))}
          </div>
          {luckComing(test) ? <LuckWait read={readLuck} onStop={luckStopped} /> : null}
          {points.state === 'read' && points.drawing.kind === 'forecast' ? <SaidAndCame drawing={points.drawing} /> : null}
          {points.state === 'failed' ? (
            <div className="mt-5"><StatePrompt compact id="lab.question.drawing-failed" actions={(copy) => <button type="button" onClick={() => setAttempt((n) => n + 1)} className={buttonClass({ variant: 'secondary', size: 'sm' })}>{copy.primary}</button>} /></div>
          ) : null}
          <div className={styles.foot}>
            <p className="max-w-[75ch] text-body-sm text-content-secondary">You have looked at these {rowWord(rowIs, 2)} {lookWords(test.looks ?? 0)}. The next look counts as {count((test.looks ?? 0) + 1)}. Each new {rowWord(rowIs, 1)} that ends is one it has not seen.</p>
            {test.can_look_again ? button('Run it again', true) : null}
          </div>
        </>
      ) : null}
      {short && !running ? <p className="mt-3 text-body-sm text-content-secondary">You have {priceText({ amount: coins.remaining, unit: coins.unit })}.</p> : null}
      {problem ? <p role="alert" className="mt-3 text-body-sm text-content-primary">{problem.text}{problem.signIn ? <> <SignInLink /></> : null}</p> : null}
    </div>
  )
}
