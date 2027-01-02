'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import LabPath from '@/components/model-lab/LabPath'
import SignInLink from '@/components/model-lab/SignInLink'
import { buttonClass } from '@/components/ui/Button'
import StatePrompt from '@/components/ui/StatePrompt'
import { ModelLabError } from '@/lib/model-lab/contract'
import { labHref } from '@/lib/model-lab/ia'
import { question } from '@/lib/model-lab/question/client'
import { count } from '@/lib/model-lab/question/numbers'
import { failureWord, LAB, priceText, RUN_TEXT, RUN_TITLES, runsBefore, STAGE_STATE, STEP_WORDS, timeText, versionsText } from '@/lib/model-lab/question/words'
import type { QuestionRun, RunStateProps } from '@/lib/model-lab/question/types'
import { pollStop, pollTab, type PollStop } from '@/lib/model-lab/run-poll'
import styles from './answer.module.css'
import own from './run.module.css'

type Stage = keyof typeof STAGE_STATE

function stageState(run: QuestionRun, stage: QuestionRun['stages'][number]): Stage {
  if (stage.skipped) return 'skipped'
  if (run.failure && run.failure.stage === stage.name) return 'failed'
  if (run.state === 'completed' || (run.state !== 'queued' && stage.index < run.current_stage)) return 'done'
  if (run.state === 'running' && stage.index === run.current_stage) return 'now'
  return run.state === 'failed' || run.state === 'cancelled' ? 'stopped' : 'later'
}

const stepWord = (run: QuestionRun): string => {
  if (!run.step) return ''
  const { of, unit } = run.step
  return of === 1 ? { year: 'year', version: 'try', measure: 'measure' }[unit] : STEP_WORDS[unit]
}

/** A run that waits, runs, failed or was stopped. Everything on it is the server's: nothing is guessed about how far it is. */
export default function RunState({ run: initial }: RunStateProps) {
  const router = useRouter()
  const [run, setRun] = useState(initial)
  const [reading, setReading] = useState<'yes' | 'late' | PollStop>('yes')
  const [stopping, setStopping] = useState(false)
  const [stopFailed, setStopFailed] = useState(false)
  const titleRef = useRef<HTMLHeadingElement>(null)
  const pressed = useRef(false)
  const id = initial.id
  const { state, receipt, failure, step, queue } = run
  const live = state === 'queued' || state === 'running'
  const inPart = state === 'completed' && failure !== null
  const isFinal = run.kind === 'final_test'
  const answerId = run.result_test_id ?? run.test_id
  const answerHref = isFinal ? labHref.answer(run.test_id, null, 'part-final-test') : labHref.answer(answerId)

  useEffect(() => {
    if (!live) return
    return pollTab({
      read: () => question.run(id),
      onRead: (next) => { setRun(next); setReading('yes') },
      onFail: (why) => {
        setReading((now) => why ?? (now === 'yes' ? 'late' : now))
        if (why === 'gone') router.refresh()
      },
    })
  }, [id, live, router])

  // The button that was pressed is gone: the focus goes to what came of it, once that is drawn.
  useEffect(() => {
    if (live || !pressed.current) return
    pressed.current = false
    titleRef.current?.focus()
  }, [live])

  // The answer opens by itself. One that is still being saved is asked for until it is there.
  const opens = state === 'completed' && !inPart
  useEffect(() => {
    if (!opens) return
    const open = () => {
      if (window.location.pathname === answerHref.split(/[?#]/)[0]) router.refresh()
      else router.replace(answerHref)
    }
    if (isFinal) return open()
    let done = false
    return pollTab({
      read: () => question.answer(answerId).then(() => true, (error: unknown) => {
        if (error instanceof ModelLabError && (error.code === 'not-found' || error.code === 'conflict')) return false
        throw error
      }),
      onRead: (there) => {
        if (!there || done) return
        done = true
        open()
      },
      onFail: (why) => { if (why) setReading(why) },
    })
  }, [opens, isFinal, answerId, answerHref, router])

  async function stop() {
    if (stopping) return
    setStopping(true)
    setStopFailed(false)
    try {
      const next = await question.cancel(id)
      pressed.current = true
      setRun(next)
    } catch (error) {
      const why = pollStop(error)
      if (why) setReading(why)
      if (why === 'gone') router.refresh()
      setStopFailed(true)
    } finally {
      setStopping(false)
    }
  }

  const title = inPart ? RUN_TEXT.inPart : RUN_TITLES[state]
  const now = run.stages.find((stage) => stage.index === run.current_stage)
  const charged = receipt && receipt.charged !== null ? `${RUN_TEXT.charged} ${priceText({ amount: receipt.charged, unit: receipt.unit })}.` : ''
  // What came back is said by the server: all of it when nothing was charged.
  const back = receipt?.charged === 0 ? ` ${RUN_TEXT.cameBack}` : failure?.refunded && receipt?.charged ? ` ${RUN_TEXT.partBack}` : ''
  const done = step ? `${count(step.done)} of ${count(step.of)} ${stepWord(run)}` : null
  const over = state === 'failed' || state === 'cancelled' || inPart

  return (
    <div className={`${styles.page} ${own.page}`} data-run-state={inPart ? 'in-part' : state}>
      <header className={styles.head}>
        <LabPath steps={[{ label: LAB.runs, href: labHref.runs() }, { label: isFinal ? RUN_TEXT.finalTest : title }]} />
        <div className="col-span-full">
          <h1 className={styles.title}>{run.statement}</h1>
        </div>
      </header>
      <p role="status" className="sr-only">{title}.{state === 'running' && now ? ` ${now.name}.` : ''}</p>

      {over ? (
        <div className={own.above}>
          <h2 ref={titleRef} tabIndex={-1} className="sr-only">{title}</h2>
          <StatePrompt
            id={inPart ? 'lab.question.run-in-part' : state === 'failed' ? 'lab.question.run-failed' : 'lab.question.run-stopped'}
            params={{ name: [inPart && receipt?.versions ? versionsText(receipt.versions) : null, failure ? failureWord(failure.code) : RUN_TEXT.byYou, `${charged}${back}`.trim()].filter(Boolean).join(' ') }}
            headingLevel="h2"
            actions={(copy) => (
              inPart ? <Link href={answerHref} className={buttonClass()} onClick={() => router.refresh()}>{copy.primary}</Link>
                : isFinal ? <Link href={answerHref} className={buttonClass()}>{RUN_TEXT.backToAnswer}</Link>
                : <Link href={labHref.ask({ from: run.test_id, version: 1 })} className={buttonClass()}>{copy.primary}</Link>
            )}
          />
        </div>
      ) : null}

      <section className={own.card} aria-labelledby={over ? undefined : 'run-now'} aria-label={over ? RUN_TEXT.stages : undefined}>
        {over ? null : (
          <>
            <h2 id="run-now" ref={titleRef} tabIndex={-1} className={`${styles.over} focus:outline-none`}>{title}</h2>
            {queue ? (
              <div className={styles.now}>
                {queue.before > 0 ? <p className={styles.big} data-queue="">{count(queue.before)} <small>{runsBefore(queue.before)}</small></p> : null}
                <p className={styles.lead}>{queue.before > 0 ? '' : `${RUN_TEXT.nextSays} `}{queue.starts_in_seconds === null ? '' : `${RUN_TEXT.starts} ${timeText(queue.starts_in_seconds)}.`}</p>
              </div>
            ) : done && state === 'running' ? (
              <div className={styles.now}>
                <p className={styles.big} data-step="">{count(step!.done)} <small>of {count(step!.of)} {stepWord(run)}</small></p>
                {now ? <p className={styles.lead}>{now.detail}.</p> : null}
              </div>
            ) : state === 'running' && now ? <p className={styles.lead}>{now.detail}.</p> : null}
            {state === 'running' ? <div className={own.bar} role="progressbar" aria-label={RUN_TITLES.running} aria-valuemin={0} aria-valuemax={100} aria-valuenow={run.progress}><span style={{ width: `${run.progress}%` }} /></div> : null}
          </>
        )}
        <ol className={own.stages} aria-label={RUN_TEXT.stages}>
          {run.stages.map((stage) => {
            const at = stageState(run, stage)
            return (
              <li key={stage.index} data-stage={at}>
                <span aria-hidden="true" className={own.mark} />
                <span className={own.name}>{stage.name}</span>
                <span className={own.detail}>{stage.detail}{(at === 'failed' || (over && at === 'now')) && done ? `, ${done}` : ''}</span>
                <span className={own.where}>{STAGE_STATE[at]}</span>
              </li>
            )
          })}
        </ol>
        <div className={own.low}>
          <p className={styles.fine}>{RUN_TEXT.price}: {priceText({ amount: receipt?.total ?? run.cost, unit: receipt?.unit ?? run.unit })}. {live ? RUN_TEXT.canClose : ''}</p>
          {live ? <button type="button" data-in-person="" className={buttonClass({ variant: 'secondary' })} aria-disabled={stopping || undefined} onClick={() => void stop()}>{stopping ? RUN_TEXT.stopping : RUN_TEXT.stop}</button> : null}
        </div>
        <p role="status" className={styles.said}>{stopFailed ? RUN_TEXT.stopFailed : reading === 'late' ? RUN_TEXT.stalled : reading === 'signed-out' ? <>{RUN_TEXT.ended} <SignInLink /></> : ''}</p>
      </section>
    </div>
  )
}
