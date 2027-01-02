'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import LabPath, { type PathStep } from '@/components/model-lab/LabPath'
import SessionEndedDialog from '@/components/model-lab/SessionEndedDialog'
import ChoiceCards from '@/components/ui/ChoiceCards'
import SegmentedControl from '@/components/ui/SegmentedControl'
import { labHref } from '@/lib/model-lab/ia'
import { rowDay } from '@/lib/model-lab/question/numbers'
import type { AskPageProps, Measure, Move } from '@/lib/model-lab/question/types'
import { ASK, KIND_WORDS, LAB, priceText } from '@/lib/model-lab/question/words'
import AddThing from '../box/AddThing'
import QuestionBox from '../box/QuestionBox'
import EstimatedDays from '../drawings/EstimatedDays'
import KindPicture from '../drawings/KindPicture'
import AskNotice from './AskNotice'
import AskTries from './AskTries'
import Choices from './Choices'
import Known, { CoinsLine, RunButton } from './Known'
import MoneyPage from './MoneyPage'
import Says from './Says'
import Start from './Start'
import StopPanel from './StopPanel'
import Things, { type Adding } from './Things'
import { useAsk } from './use-ask'
import styles from './Ask.module.css'

const NONE: ReadonlySet<number> = new Set()

/** The page to ask (FV-153): it draws the server's answer about a question, and every press sends what changes. */
export default function AskPage({ start, first, coins, data }: AskPageProps) {
  const state = useAsk(first)
  const { ask, facts, stop, price, busy, starting, notice } = state
  /** The question whose words are in the box. The next answer is another one, so the box goes with it; a refusal leaves it open with what was written. */
  const [edited, setEdited] = useState<typeof ask>(null)
  const editing = ask !== null && edited === ask
  const [adding, setAdding] = useState<Adding | null>(null)
  const [open, setOpen] = useState<ReadonlySet<number>>(NONE)
  /** Choices that a stop put away come back when a word of the sentence opens one. */
  const [wanted, setWanted] = useState(false)
  const main = useRef<HTMLDivElement>(null)
  const says = useRef<HTMLHeadingElement>(null)
  const title = useRef<HTMLHeadingElement>(null)
  const addButton = useRef<HTMLButtonElement>(null)

  // What was pressed can be gone in the answer: the focus then goes to what changed, never to the top of the page.
  const seen = useRef(ask)
  useEffect(() => {
    if (seen.current === ask) return
    seen.current = ask
    const at = document.activeElement
    if (!at || at === document.body) (says.current ?? title.current)?.focus({ preventScroll: true })
  }, [ask])

  const move = (moves: readonly Move[]) => state.act(moves)
  const openChoice = (number: number) => {
    setWanted(true)
    setOpen((now) => new Set(now).add(number))
    requestAnimationFrame(() => {
      const row = main.current?.querySelector<HTMLElement>(`[data-ask-choice="${number}"]`)
      row?.scrollIntoView({ block: 'center', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
      row?.querySelector<HTMLElement>('button')?.focus({ preventScroll: true })
    })
  }
  const closeList = () => { setAdding(null); (addButton.current ?? says.current)?.focus() }
  const movesOf = (measure: Measure): readonly Move[] => (adding?.as === 'measure' ? [{ do: 'measure', line: adding.line, concept: measure.concept, thing: measure.thing, detail: measure.detail }] : [{ do: 'other_thing', line: adding?.line, thing: measure.thing }])

  const said = notice ? <AskNotice id={notice.id} says={notice.says} actions={(primary) => <button type="button" className={styles.quiet} onClick={() => {
    // The button goes with the notice: the focus waits on the page and not at its top.
    (says.current ?? main.current)?.focus({ preventScroll: true })
    if (notice.retry) notice.retry()
    else if (notice.id === 'lab.question.ask-not-run') state.run()
    else state.dismiss()
  }}>{primary}</button>} /> : null
  // Always there, so that a reader who listens is told once of what comes into it.
  const news = <div className={styles.news} role="status" data-news="">{said}</div>
  const shell = (steps: readonly PathStep[], body: ReactNode, docked = false) => (
    <div ref={main} tabIndex={-1} className={styles.page} data-ask-page={ask ? 'question' : 'start'} data-docked={docked || undefined} aria-busy={busy || starting || undefined}>
      <div className={styles.top}><LabPath steps={steps} /><CoinsLine coins={coins} /></div>
      {body}
      <p className={styles.close}><span>{LAB.past}</span><span>Data to {rowDay(ask?.data.to ?? data, 'day')}</span></p>
      <SessionEndedDialog open={state.ended} state="lab.composer.refused.unauthenticated" onClose={state.closeEnded} returnFocusRef={main} />
    </div>
  )

  if (!ask) {
    return shell([{ label: ASK.title }], (
      <>
        <h1 className="sr-only">{ASK.title}</h1>
        {state.opening ? <div className={styles.waiting} role="status"><span className="sr-only">{ASK.opening}</span><span className={styles.bone} /><span className={styles.bone} /><span className={styles.bone} /></div> : <Start start={start} text={state.refusedText} busy={busy} onAsk={state.type} onMove={(moves, starter) => (starter ? state.begin(starter, moves) : move(moves))}>{news}</Start>}
      </>
    ))
  }

  const test = ask.from && 'test_id' in ask.from ? ask.from : null
  const canRun = price !== null && stop === null && ask.refusal === null
  /** What cannot run for want of data has nothing to count; what cannot be calculated has, and its choices can put it right. */
  const without = stop !== null && stop.kind !== 'cannot_be_calculated'
  const known = facts !== null && !without
  const estimated = facts?.estimated.measures.filter((measure) => measure.estimated > 0) ?? []
  const short = test !== null && estimated.length === 1
  const choices = ask.choices && (!without || wanted) ? <Choices choices={ask.choices} facts={facts} open={open} onOpen={setOpen} onMove={move} busy={busy} /> : null
  const runButton = canRun ? <RunButton onRun={state.run} starting={starting} busy={busy} /> : null
  return shell(test ? [{ label: ASK.result, href: labHref.answer(test.test_id, test.version) }, { label: ASK.again }] : [{ label: ASK.title }], (
    <>
      {ask.title && !editing ? (
        <div className={styles.head}>
          <h1 ref={title} tabIndex={-1} className={styles.title}>{ask.title}</h1>
          <div className={styles.acts}>
            {test ? <span className={styles.cap}>{ASK.tryNumber} {ask.tries.this}</span> : <button type="button" className={styles.quiet} onClick={() => setEdited(ask)}>{LAB.edit}</button>}
            <button type="button" className={styles.quiet} onClick={() => { setEdited(null); setAdding(null); setOpen(NONE); setWanted(false); state.startOver(); main.current?.focus({ preventScroll: true }) }}>{ASK.startOver}</button>
          </div>
        </div>
      ) : (
        <div onKeyDown={(event) => { if (event.key === 'Escape' && ask.title) { setEdited(null); requestAnimationFrame(() => title.current?.focus()) } }}>
          <h1 className="sr-only">{ask.title ?? ASK.title}</h1>
          <QuestionBox text={ask.title ?? ''} busy={busy} autoFocus={editing} onAsk={(text) => move([{ do: 'said', text }])} onPick={move} />
        </div>
      )}
      {test ? <p className={styles.fine}>{ASK.changeOrRun}</p> : ask.hand_over ? null : <Things ask={ask} act={move} onAdd={(next) => setAdding((now) => (now?.as === 'add' && next.as === 'add' ? null : next))} busy={busy} adding={adding} addButton={addButton} />}
      {adding ? <AddThing key={`${adding.as}:${adding.line}`} role={adding.role} query={adding.query} movesOf={adding.as === 'add' ? undefined : movesOf} onPick={(moves) => { closeList(); move(moves) }} onClose={closeList} busy={busy} /> : null}
      {news}
      <div className={styles.cols}>
        <div className={styles.stack}>
          {test ? null : (
            <section className={styles.panel} aria-label={ASK.kinds}>
              <ChoiceCards label={ASK.kinds} value={ask.kind} disabled={busy} cards={ask.kinds.map(({ kind }) => ({ value: kind, label: KIND_WORDS[kind], picture: <KindPicture kind={kind} /> }))} onChange={(kind) => move([{ do: 'kind', kind }])} />
              {ask.kind === null ? <p className={styles.pickKind}>{ASK.pickKind}</p> : null}
              {ask.answers.length > 1 ? (
                <div className={styles.answerAs}>
                  <span className={styles.cap}>{ASK.answerIs}</span>
                  <SegmentedControl options={ask.answers.map((answer) => answer.as)} optionDetails={Object.fromEntries(ask.answers.map((answer) => [answer.as, { label: answer.says }]))} value={ask.answer_as} ariaLabel={ASK.answerIs} onChange={(as) => move([{ do: 'answer', as }])} analyticsId="lab_question_answer" />
                </div>
              ) : null}
            </section>
          )}
          {ask.hand_over ? <MoneyPage over={ask.hand_over} /> : null}
          {ask.says.length ? <Says ask={ask} act={move} onAdd={setAdding} onChoice={openChoice} busy={busy} heading={says} /> : null}
          {ask.tries.rows.length ? <AskTries tries={ask.tries} /> : null}
          {test ? choices : null}
        </div>
        <div className={styles.stack}>
          {known ? <Known ask={ask} facts={facts} price={price} coins={coins} canRun={canRun} short={short}>{runButton ? <div className={styles.wideRun}>{runButton}</div> : null}</Known> : null}
          {stop ? <StopPanel key={`${stop.code}:${stop.text}`} stop={stop} questionId={ask.question_id ?? null} onMove={move} onEdit={() => { setEdited(ask); window.scrollTo({ top: 0 }) }} /> : null}
        </div>
      </div>
      {known && !short && estimated.length ? <div className={styles.panel}><EstimatedDays estimated={facts.estimated} rowIs={facts.judged?.row_is ?? null} onMove={move} busy={busy} /></div> : null}
      {test ? null : choices}
      <p className="sr-only" role="status">{starting ? ASK.starting : busy ? ASK.waiting : facts?.state === 'counted' && facts.judged ? `${LAB.known}: ${facts.judged.rows}` : ''}</p>
      {canRun && price ? (
        <div className={styles.dock} data-ask-dock="">
          <span><b>{priceText(price)}</b>{price.provisional ? ASK.anExamplePrice : ''}</span>
          {runButton}
        </div>
      ) : null}
    </>
  ), canRun)
}
