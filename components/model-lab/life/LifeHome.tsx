import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import { Suspense } from 'react'
import Allowance from '@/components/model-lab/Allowance'
import { LabPivot } from '@/components/model-lab/home/LabStage'
import Problem from '@/components/model-lab/Problem'
import { buttonClass } from '@/components/ui/Button'
import Skeleton from '@/components/ui/Skeleton'
import StatePrompt from '@/components/ui/StatePrompt'
import { boardElement } from '@/lib/model-lab/board-elements'
import { load } from '@/lib/model-lab/context'
import type { Viewer } from '@/lib/model-lab/contract'
import { LAB_TITLE, labHref } from '@/lib/model-lab/ia'
import type { ModelItem } from '@/lib/model-lab/life/read'
import { lifeContext } from '@/lib/model-lab/life/server'
import { aboutText, coins, fullDay, LIFE, nowWords, shortDay } from '@/lib/model-lab/life/words'
import { coinsAmount, count } from '@/lib/model-lab/question/numbers'
import { questionContext } from '@/lib/model-lab/question/server'
import { RUN_TITLES, STEP_WORDS } from '@/lib/model-lab/question/words'
import MakeModel from './MakeModel'
import ModelRows from './ModelRows'
import StopTest from './StopTest'
import styles from './life.module.css'

const PICTURES = {
  find: <><circle cx="10" cy="20" r="4" fill="var(--network-node)" /><circle cx="22" cy="12" r="4" fill="var(--network-node)" /><circle cx="26" cy="25" r="4" fill="var(--network-node)" /><circle cx="60" cy="9" r="5.5" fill="var(--accent)" /></>,
  bring: <><path d="M6 17H40M32 9l9 8-9 8" stroke="var(--network-node)" strokeWidth="2" /><rect x="48" y="5" width="22" height="24" rx="3" stroke="var(--text)" strokeWidth="2" /></>,
  assistant: <><path d="M4 28h16V20h16v-7h16V6h20" stroke="var(--network-node)" strokeWidth="2" /><circle cx="68" cy="6" r="5" fill="var(--accent)" /></>,
} as const

/** Another way to begin. Without an address it is not open yet, and says so. */
function Way({ picture, title, says, href }: { picture: keyof typeof PICTURES; title: string; says: string; href: string | null }) {
  const inside = <><svg className={styles.wayPicture} viewBox="0 0 76 34" fill="none" aria-hidden="true">{PICTURES[picture]}</svg><b>{title}</b><span>{says}</span>{href ? <ChevronRight size={16} aria-hidden="true" /> : null}</>
  return <li>{href ? <Link href={href} className={styles.way}>{inside}</Link> : <div className={styles.way} data-not-open="">{inside}</div>}</li>
}

/** The sentence opens with the forecast of the examples. Without one the page to ask is one press away. */
async function FirstSentence() {
  const { api } = await questionContext()
  const start = await load(() => api.start())
  const starter = start.ok ? start.data.starters.find((one) => one.kind === 'forecast') : null
  const ask = starter ? await load(() => api.ask({ question: null, from: null, dropped: [], typed: null, moves: starter.moves })) : null
  if (ask?.ok && ask.data.question !== null && !ask.data.refusal) return <MakeModel first={ask.data} />
  return <div className={styles.askRow}><Link href={labHref.ask()} className={buttonClass()}>Make it</Link><span className={styles.fine}>Making it is free. Each test on the past has its price before it runs.</span></div>
}

type Day = Readonly<{ key: string; day: string; estimated: boolean; title: string; says: string }>
/** What comes next, by day: the figures that somebody waits for, and the next forecasts. */
function nextDays(models: readonly ModelItem[], near: string): readonly Day[] {
  const waits = new Map<string, ModelItem[]>(), speaks = new Map<string, ModelItem[]>()
  for (const model of models) {
    if (model.now?.expected) { const key = `${model.now.expected.by} ${model.now.expected.kind}`; waits.set(key, [...(waits.get(key) ?? []), model]) }
    if (model.next_on && model.state === 'forecasting') speaks.set(model.next_on, [...(speaks.get(model.next_on) ?? []), model])
  }
  const value = (model: ModelItem) => nowWords(model, near).value ?? ''
  return [
    ...[...waits].map(([key, own]) => ({
      key, day: key.slice(0, 10), estimated: key.endsWith('estimated'), title: own.length === 1 ? `${own[0].name}${own[0].now?.about ? `, for ${aboutText(own[0].now.about, near)}` : ''}` : `${count(own.length)} models wait for a figure`,
      says: own.length === 1 ? `1 model has a forecast: ${value(own[0])}` : own.map((model) => `${model.name}: ${value(model)}`).join('. '),
    })),
    ...[...speaks].map(([day, own]) => ({ key: `${day} next`, day, estimated: false, title: own.length === 1 ? `${own[0].name}: its next forecast` : `${count(own.length)} models make their next forecast`, says: own.length === 1 ? own[0].speaks : own.map((model) => model.name).join(', ') })),
  ].sort((a, b) => a.day.localeCompare(b.day))
}
const MOST_DAYS = 6

function NextDays({ models, near }: { models: readonly ModelItem[]; near: string }) {
  const days = nextDays(models, near)
  return (
    <section className={styles.panel} aria-labelledby="next-days">
      <h2 id="next-days" className={`${styles.h2} mb-1.5`}>{LIFE.nextDays}</h2>
      {days.length ? <ul className={styles.list}>{days.slice(0, MOST_DAYS).map((one) => <li key={one.key} className={styles.line}><div><time dateTime={one.day}>{shortDay(one.day, near)}</time>{one.estimated ? <span className={styles.small}>estimated</span> : null}</div><div>{one.title}<span className={styles.small}>{one.says}</span></div></li>)}</ul> : <p className={styles.fine}>{LIFE.nothingNext}</p>}
      {days.length > MOST_DAYS ? <p className={styles.fine}>{count(days.length - MOST_DAYS)} later</p> : null}
    </section>
  )
}

const MOST_RUNS = 4
/** What runs or waits to run now, each with its Stop. */
async function WorkingNow() {
  const { api } = await questionContext()
  const [running, queued] = await Promise.all([load(() => api.questions({ state: 'running', limit: MOST_RUNS })), load(() => api.questions({ state: 'queued', limit: MOST_RUNS }))])
  const rows = [running, queued].flatMap((read) => (read.ok ? read.data.items : [])).filter((row) => row.run_id !== null && (row.state === 'running' || row.state === 'queued'))
    .filter((row, i, all) => all.findIndex((one) => one.run_id === row.run_id) === i).slice(0, MOST_RUNS)
  const runs = await Promise.all(rows.map((row) => load(() => api.questionRun(row.run_id!))))
  return (
    <section className={styles.panel} aria-labelledby="working-now">
      <h2 id="working-now" className={`${styles.h2} mb-1.5`}>{LIFE.workingNow}</h2>
      {!running.ok && !queued.ok ? <Problem error={running.error} surface="inline" /> : rows.length === 0 ? <p className={styles.fine}>{LIFE.nothingWorks}</p> : (
        <ul className={styles.list}>
          {rows.map((row, i) => {
            const read = runs[i], run = read.ok ? read.data : null
            const says = [run?.step ? `${count(run.step.done)} of ${count(run.step.of)} ${STEP_WORDS[run.step.unit]} done` : RUN_TITLES[row.state === 'running' ? 'running' : 'queued'], run ? coins(run.cost, run.unit) : null].filter(Boolean).join('. ')
            return <li key={row.run_id} className={styles.line} data-wide="" data-working={row.state}><div><Link href={labHref.run(row.run_id!)} className={`${styles.working} underline decoration-[var(--line-strong)] underline-offset-[3px]`}>{row.short_name}</Link><span className={styles.small}>{says}</span></div><StopTest id={row.run_id!} title={row.short_name} /></li>
          })}
        </ul>
      )}
    </section>
  )
}

/**
 * The top of the Lab's home where kept models are open: make one, what each says now, what comes next and what runs.
 * What tests with money have stands under it, as before.
 */
export default async function LifeHome({ viewer }: { viewer: Viewer }) {
  const { api } = await lifeContext()
  const read = await load(() => api.models({ limit: 100 }))
  const { remaining, unit } = viewer.quota
  const models = read.ok ? read.data.items : []
  const near = read.ok ? read.data.data.to : ''
  return (
    <div className={styles.page} data-life-home="">
      <header className="relative flex flex-wrap items-center justify-between gap-x-6 gap-y-3" data-rankings-band="">
        <LabPivot />
        <h1 className={styles.title} data-lab-home-name="">{LAB_TITLE}</h1>
        <div className="flex items-center gap-3.5" {...boardElement('home.coins')}>
          <Allowance viewer={viewer} />
          {viewer.plan === 'free' || remaining === null ? null : <span className={styles.fine}>{coinsAmount(remaining)} {remaining === 1 ? unit.one : unit.many} left</span>}
        </div>
      </header>
      <section className={styles.ask} aria-labelledby="make-a-model">
        <h2 id="make-a-model" className={styles.h2}>Make a model</h2>
        <Suspense fallback={<div className="space-y-3 py-2"><Skeleton className="h-10 w-full" /><Skeleton className="h-11 w-36" /></div>}><FirstSentence /></Suspense>
        <ul className={styles.ways} aria-label="Other ways to begin">
          <Way picture="find" title="Look for a pattern" says="When you have no idea yet" href={labHref.ask()} />
          <Way picture="bring" title="Bring in a model" says="Made outside, judged here" href={labHref.bringIn()} />
          <Way picture="assistant" title="Let an assistant try" says={LIFE.assistant} href={null} />
        </ul>
      </section>
      <section aria-labelledby="your-models" className="min-w-0">
        <div className={styles.row}><h2 id="your-models" className={styles.h2}>{LIFE.yourModels}</h2><Link href={labHref.forecasts()} className={styles.quiet}>{LIFE.all}</Link></div>
        {!read.ok ? <Problem error={read.error} surface="inline" /> : models.length === 0 ? <StatePrompt id="lab.life.no-models" actions={(copy) => <Link href={labHref.ask()} className={buttonClass()}>{copy.primary}</Link>} /> : <ModelRows models={models} near={near} />}
      </section>
      <div className={styles.two}>
        {models.length ? <NextDays models={models} near={near} /> : null}
        <Suspense fallback={<Skeleton className="h-40" />}><WorkingNow /></Suspense>
      </div>
      <p className={styles.close}><span>{LIFE.past}</span>{near ? <span>Data to {fullDay(near)}</span> : null}</p>
    </div>
  )
}
