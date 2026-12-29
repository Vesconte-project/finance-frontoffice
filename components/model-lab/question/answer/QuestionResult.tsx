import type { ReactNode } from 'react'
import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import LabPath from '@/components/model-lab/LabPath'
import { buttonClass } from '@/components/ui/Button'
import PromptPanel from '@/components/ui/PromptPanel'
import RetryButton from '@/components/ui/RetryButton'
import { labHref } from '@/lib/model-lab/ia'
import {
  apartQuestion, dataTo, fiveCounting, fiveNumbers, LAB, newerData, PART_WORDS, removedText, RESULT, STOP_TITLES, STOP_WORDS, stopSource, timesUnder, unavailableWord, underText, withdrawnText, withdrawnTitle,
} from '@/lib/model-lab/question/words'
import type { Answer, Coins, Drawing } from '@/lib/model-lab/question/types'
import ChanceBars from '../drawings/ChanceBars'
import QuestionDrawing from '../drawings/QuestionDrawing'
import SimpleBars from '../drawings/SimpleBars'
import FinalTest from '../final-test/FinalTest'
import FiveNumbers from '../numbers/FiveNumbers'
import Parts from '../parts/Parts'
import QuestionAsked from '../parts/QuestionAsked'
import SeveralTries from '../tries/SeveralTries'
import TriesTable from '../tries/TriesTable'
import AskNext from './AskNext'
import { AskWith, StopOffers } from './AskWith'
import CountingAgain from './CountingAgain'
import Estimated from './Estimated'
import MainCard from './MainCard'
import ResultActions from './ResultActions'
import Said from './Said'
import styles from './answer.module.css'

/** A result, whatever its state. `drawing` is null when there is none to draw; `drawingFailed` when it did not load. */
export type QuestionResultProps = Readonly<{ answer: Answer; drawing: Drawing | null; /** The months that the final test opened. */ apart: Drawing | null; drawingFailed: boolean; coins: Coins }>

const again = (answer: Answer) => (
  <Link href={labHref.ask({ from: answer.test_id, version: answer.version?.number ?? 1 })} className={buttonClass({ size: 'sm', variant: 'secondary' })}>{LAB.testAgain}</Link>
)

/** The five numbers, or why this run has none. A yes or no is measured in a second way, which opens its own five. */
function Trust({ answer }: { answer: Answer }) {
  const { trust, shown, version } = answer
  if (!trust) {
    return (
      <PromptPanel surface="inline" status="empty" statusLabel={answer.unavailable.trust === 'old_run' ? RESULT.oldLabel : unavailableWord(answer, 'trust')} title={RESULT.oldTitle} headingLevel="h2"
        description={RESULT.oldSays} actions={answer.can.includes('test_again') ? again(answer) : null} />
    )
  }
  const [first, second] = trust.statements
  if (trust.state === 'counting' || !first) return <><CountingAgain testId={answer.test_id} version={version?.number ?? null} /><FiveNumbers five={fiveCounting(answer)} counting /></>
  return (
    <FiveNumbers five={fiveNumbers(first, answer)}>
      {second ? (
        <details className={styles.second} data-second="">
          <summary>
            <b className={styles.strong}>{RESULT.secondWay} {apartQuestion(answer.period?.row_is ?? 'month')}</b>{' '}
            {shown && 'says' in shown ? <Said pieces={shown.says} /> : null}
            {second.luck ? <> {RESULT.luckAsWell} <b className={styles.strong}>{timesUnder(second.luck.counted_in_100)}</b>.</> : null}{' '}
            <span className={styles.open}>{RESULT.secondFive}</span>
          </summary>
          <div><FiveNumbers five={fiveNumbers(second, answer)} heading="h3" /></div>
        </details>
      ) : null}
    </FiveNumbers>
  )
}

/** The place of the drawing: the drawing, or why it is not there. */
function DrawingPlace({ answer, drawing, apart, failed }: { answer: Answer; drawing: Drawing | null; apart: Drawing | null; failed: boolean }) {
  if (drawing && answer.drawing) return <QuestionDrawing drawing={drawing} about={answer.drawing} rowIs={answer.period?.row_is ?? 'day'} apart={apart} />
  if (failed) {
    return (
      <PromptPanel surface="inline" status="error" statusLabel={RESULT.failedLabel} title={RESULT.drawingFailed} headingLevel="h2" description={RESULT.restStays}
        actions={<RetryButton feedback={false} variant="secondary" size="sm" analyticsId="model_lab_drawing_retry">{RESULT.tryAgain}</RetryButton>} />
    )
  }
  return answer.files_removed_at
    ? <PromptPanel surface="inline" status="empty" statusLabel={RESULT.removedLabel} title={RESULT.removedTitle} headingLevel="h2" description={removedText(answer.files_removed_at)} actions={again(answer)} />
    : <PromptPanel surface="inline" status="empty" statusLabel={unavailableWord(answer, 'drawing')} title={RESULT.notDrawn} headingLevel="h2" description={RESULT.restStays} actions={null} />
}

function Stopped({ answer, stop }: { answer: Answer; stop: NonNullable<Answer['stop']> }) {
  const why = STOP_WORDS[stop.code](stop)
  return (
    <div className="space-y-5" data-stopped={stop.kind}>
      <PromptPanel surface="inline" status="warning" statusLabel={RESULT.stopped} title={STOP_TITLES[stop.kind]} headingLevel="h2"
        description={stop.text ? <><b className={styles.strong}>{stop.text}</b>: {why.charAt(0).toLowerCase() + why.slice(1)}</> : why}
        note={<>{stop.source ? <>{stopSource(stop.source)} </> : null}{RESULT.notATry}</>}
        actions={<StopOffers offers={stop.offers} from={{ test_id: answer.test_id, version: answer.version?.number ?? 1 }} text={stop.text ?? answer.title} questionId={answer.question_id} />} />
      {answer.question ? <details className={`${styles.panel} ${styles.asked}`}><summary>{PART_WORDS.question}<ChevronRight aria-hidden="true" size={14} /></summary><div><QuestionAsked answer={answer} /></div></details> : null}
    </div>
  )
}

function OneAnswer({ answer, drawing, apart, drawingFailed, coins }: QuestionResultProps) {
  const besides = answer.extras.filter((x) => x.extra === 'without_rows_already_so' && x.says.length)
  const chances = answer.shown && 'bins' in answer.shown ? answer.shown.bins_title : null
  const bars = chances ? <><ChanceBars answer={answer} />{besides.map((x, i) => <p key={i} className={`${styles.fine} ${styles.beside}`}><Said pieces={x.says} /></p>)}</> : null
  // A relation has one estimated line across the page; a forecast has a small card under its five numbers.
  const drawn = drawing !== null && answer.drawing !== null
  const across = answer.type === 'link' || answer.type === 'after'
  return (
    <>
      {answer.withdrawn.map((x) => (
        <div key={x.name} className={styles.above} data-withdrawn="">
          <PromptPanel surface="inline" compact status="warning" statusLabel={RESULT.withdrawnLabel} title={withdrawnTitle(x.name)} headingLevel="h2" description={withdrawnText(x.source, x.on, x.values)}
            actions={<AskWith from={{ test_id: answer.test_id, version: answer.version?.number ?? 1 }} moves={x.moves}>{RESULT.askWithout}</AskWith>} />
        </div>
      ))}
      <div className={styles.cols}>
        <MainCard answer={answer} alone={!drawn} />
        <div className={styles.side}>
          <Trust answer={answer} />
          {across ? null : <Estimated answer={answer} />}
        </div>
        <section aria-label={RESULT.drawing} className={drawn ? `${styles.panel} ${styles.draw}` : styles.notDrawn} data-drawing=""><DrawingPlace answer={answer} drawing={drawing} apart={apart} failed={drawingFailed} /></section>
        {chances ? (
          <div className={styles.low}>
            <div className={`${styles.panel} ${styles.pad} ${styles.wideOnly}`}>{bars}</div>
            <details className={`${styles.panel} ${styles.onPhone} ${styles.row}`}><summary>{chances}<ChevronRight aria-hidden="true" size={14} /></summary>{bars}</details>
          </div>
        ) : answer.type === 'number' && answer.against ? <div className={`${styles.low} ${styles.panel} ${styles.pad} ${styles.wideOnly}`}><SimpleBars answer={answer} /></div> : null}
        {across ? null : <Estimated answer={answer} className={styles.onPhone} />}
      </div>
      {across ? <div className={styles.wide}><Estimated answer={answer} /></div> : null}
      <Parts answer={answer} finalTest={<FinalTest answer={answer} coins={coins} />}
        triesTable={answer.tries ? <TriesTable tries={answer.tries} current={answer.version ? { testId: answer.test_id, version: answer.version.number } : null} /> : null} />
    </>
  )
}

export default function QuestionResult(props: QuestionResultProps) {
  const { answer } = props
  const { data, version } = answer
  const under = underText(answer)
  const name = answer.try.number > 1 ? `${answer.short_name}, try ${answer.try.number}` : answer.short_name
  let body: ReactNode
  if (answer.list) body = <SeveralTries answer={answer} />
  else if (answer.stop) body = <Stopped answer={answer} stop={answer.stop} />
  else body = <OneAnswer {...props} />
  return (
    <div className={styles.page} data-question-result={answer.state}>
      <header className={styles.head}>
        <LabPath steps={[{ label: LAB.runs, href: labHref.runs() }, { label: name }]} />
        <ResultActions key={`${answer.kept_at}:${answer.shared_at}`} of={{ test_id: answer.test_id, question_id: answer.question_id, title: answer.title, can: answer.can, kept_at: answer.kept_at, shared_at: answer.shared_at }} version={version?.number ?? null} canCompare={answer.state === 'finished'} />
        <div className={styles.words}>
          <h1 className={styles.title}>{answer.title}</h1>
          {under ? <p className={styles.under}>{under}</p> : null}
          {answer.unavailable.tries === 'of_the_owner' ? <p className={styles.under} data-shared-by-another="">{RESULT.shared}</p> : null}
        </div>
      </header>
      {body}
      <AskNext next={answer.ask_next} />
      <footer className={styles.foot}>
        <span>{answer.type === 'number' || answer.type === 'yes_no' ? LAB.forecastPast : LAB.past}</span>
        <span>{dataTo(data.to)}{data.newer_to ? <> · {newerData(data.newer_to)} {answer.can.includes('test_again') ? <Link className={styles.quiet} href={labHref.ask({ from: answer.test_id, version: version?.number ?? 1 })}>{LAB.testAgain}</Link> : null}</> : null}</span>
      </footer>
    </div>
  )
}
