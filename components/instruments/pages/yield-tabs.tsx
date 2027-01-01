'use client'

import { use, useMemo, type ReactNode } from 'react'
import Answered from '@/components/instruments/Answered'
import InPlaceOf from '@/components/instruments/InPlaceOf'
import InstrumentHero from '@/components/instruments/InstrumentHero'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import Correlation from '@/components/instruments/Correlation'
import { SourceWords } from '@/components/instruments/SourceLines'
import { BreakEven, Implied, Maturities, PriceChange, ShadeChoice, YieldCurve, YieldField } from '@/components/instruments/bonds/CurveBlocks'
import { DailyChanges, Interest, MonthChoice, YieldChanges, YieldRanking } from '@/components/instruments/bonds/YieldBlocks'
import { useWhenHere } from '@/hooks/useWhenHere'
import ResearchChapter from '@/components/stocks/research/ResearchChapter'
import type { Answer } from '@/lib/instruments/answer'
import { auctionMarks, auctionsIn, nextAuction } from '@/lib/instruments/auctions'
import type { CurveKind } from '@/lib/instruments/bonds'
import type { YieldsByCountry } from '@/lib/instruments/countries'
import type { InstrumentEvents } from '@/lib/instruments/events'
import type { FundMoves } from '@/lib/instruments/fund'
import { fieldOpens, maturityName, snapshotsOf, type CurveHistory, type CurveNow, type YieldStudy } from '@/lib/instruments/rates'
import type { RankedRow } from '@/lib/instruments/view'
import { stateCopy } from '@/lib/state-copy'
import decisions from './decisions.module.css'
import styles from './Yields.module.css'

/** The curve is drawn all the same, so the state is a line under it and takes no place of its own. */
const PAST_FAILED = stateCopy('instrument.past.failed')

/**
 * The blocks of a government's bonds that have figures, one for each place of `being-built.ts`. Each waits for its own
 * answer, and draws the place that waits (`waiting`) where the answer has nothing for it.
 */
type At = { name: string; /** The address the reader is at. */ page: string; /** The tab's first answer, which says for all of them that a limit is reached. */ first: Promise<Answer<unknown>> }
type Study = At & { study: Promise<Answer<YieldStudy>>; line: string }
type Now = At & { now: Promise<Answer<CurveNow>> }
type Waiting = { waiting: ReactNode }
/** The auctions of the bonds: here as the page was laid out, or on their way. */
type Auctions = { auctions: Promise<Answer<InstrumentEvents | null>> | Answer<InstrumentEvents | null> }

export function StudyChapter({ name, page, study, line, auctions, waiting }: Omit<Study, 'first'> & Auctions & Waiting) {
  const label = `${maturityName(line)} yield`
  return (
    <Answered answer={study} name={name} ticker={name} page={page} limit="instrument" minHeight="30rem" around={(inside) => <ResearchChapter id="study" label={label}>{inside}</ResearchChapter>}>
      {({ view }) => <Study key={line} label={label} line={line} view={view} auctions={auctions} readings={waiting} />}
    </Answered>
  )
}

/** The next auction of the bonds that are drawn stands under the chart. While it is not known whether there is one, its place is kept, and stays. */
function Study({ line, view, auctions, ...hero }: Auctions & { line: string; label: string; view: YieldStudy['view']; readings: ReactNode }) {
  const came = useWhenHere(auctions), next = nextAuction(auctionsIn(came), line), last = view.series[0].points.at(-1)!.date
  const drawn = useMemo(() => { const place = next ?? ('state' in auctions ? null : { label: `${maturityName(line)} auction`, date: last, unknown: true as const }); return place ? { ...view, next: place } : view }, [view, next, auctions, line, last])
  return <InstrumentHero {...hero} view={drawn} level="The yield" defaultRange="10Y" />
}

export function InterestBlock({ now, line, waiting, ...at }: Now & Waiting & { line: string }) {
  const said = { ...at, ticker: at.name, name: 'Interest by maturity', limit: 'instrument', minHeight: '20rem' } as const
  return <Answered answer={now} {...said}>{({ interest }) => <Answered answer={interest} {...said}>{(came) => (came ? <Interest {...came} selected={line} /> : waiting)}</Answered>}</Answered>
}

export function ChangesBlock({ now, line, ...at }: Now & { line: string }) {
  return <Answered answer={now} ticker={at.name} {...at} name="Change in yields" limit="instrument" minHeight="20rem">{({ pay, late }) => <YieldChanges pay={pay} late={late} selected={line} />}</Answered>
}

/** As many countries as have such a yield: laid out unseen, they are the room of a list that is still being read. */
const ROOM: readonly RankedRow[] = Array.from({ length: 19 }, (_, index) => ({ key: `${index}`, name: 'Country', value: 1 }))
export type Ranking = YieldsByCountry & { twice: boolean }
/** Its answer is `null` where the backend has no such yields, or those of one country alone. */
export function CountriesBlock({ ranking, twice, waiting, ...at }: At & Waiting & { ranking: Promise<Answer<Ranking | null>> | Answer<Ranking | null>; /** Of the page's own yields, as far as it is known before the list. */ twice: boolean }) {
  const room = <YieldRanking date="2026-01" rows={ROOM} own={null} unit={{ kind: 'percent', decimals: 2 }} twice={twice} />
  const around = (inside: ReactNode) => <InPlaceOf place={room}>{inside}</InPlaceOf>
  return <Answered answer={ranking} ticker={at.name} {...at} name="10-year, by country" limit="instrument" around={around}>{(came) => (came ? <YieldRanking {...came} /> : around(waiting))}</Answered>
}

export function MonthActions({ study, ...at }: Omit<Study, 'line'>) {
  return <Answered answer={study} ticker={at.name} {...at} first={study} limit="instrument" around={() => null}>{({ months }) => (months.length ? <MonthChoice months={months} /> : null)}</Answered>
}

export function DailyBlock({ study, line, auctions, short, waiting, ...at }: Study & Auctions & Waiting & { /** It keeps its own height beside a list that can be opened to many times that. */ short: boolean }) {
  const sold = auctionsIn(useWhenHere(auctions)), chart = <Answered answer={study} ticker={at.name} {...at} name="Daily changes" limit="instrument" minHeight="22rem">{({ months }) => (months.length ? <DailyChanges months={months} line={line} term={maturityName(line)} events={sold ? 'Policy rate or auction' : 'Policy rate'} more={sold ? (day) => auctionMarks(sold, day) : undefined} /> : waiting)}</Answered>
  return short ? <div className={decisions.short}>{chart}</div> : chart
}

type History = { history: Promise<Answer<CurveHistory | null>> }

export function CurveBlock({ now, history, real, ...at }: Omit<Now, 'first'> & History & { real: Promise<Answer<CurveHistory | null>> }) {
  return <Answered answer={now} ticker={at.name} {...at} name="Yield curve" limit="instrument" minHeight="38rem">{(data) => <Curve data={data} history={history} real={real} name={at.name} />}</Answered>
}

/** The curve waits for its past dates too: a slider that came later would move the page. Without them it has the last close alone. */
function Curve({ data, history, real, name }: { data: CurveNow; real: Promise<Answer<CurveHistory | null>>; name: string } & History) {
  const months = { nominal: use(history), real: use(real) }
  const kinds = data.kinds.map(({ key, label, terms, now, past }): CurveKind => { const came = months[key]; return { key, label, terms, past, history: came.state === 'ready' && came.data ? snapshotsOf(came.data, now) : [{ date: now.date, values: now.values }] } })
  return <YieldCurve kinds={kinds} of={name} note={data.kinds.some(({ key }) => months[key].state !== 'ready') ? `${PAST_FAILED.title}. ${PAST_FAILED.description}` : undefined} />
}

export function FieldActions({ history, ...at }: At & History) {
  return <Answered answer={history} ticker={at.name} {...at} first={history} limit="instrument" around={() => null}>{(came) => (came ? <ShadeChoice measures={came.field.measures} /> : null)}</Answered>
}

export function FieldBlock({ history, waiting, ...at }: At & History & Waiting) {
  return (
    <Answered answer={history} ticker={at.name} {...at} name="Yield history" limit="instrument" minHeight="24rem">
      {(came) => {
        if (!came) return waiting
        const { terms, months, values, field } = came, curves = field.dates.map((date) => { const place = months.indexOf(date.slice(0, 7)); return { date, values: Object.fromEntries(terms.map(({ key }) => [key, values[key][place]])) } })
        return <YieldField field={{ ...field, curves, opens: fieldOpens(field.dates) }} terms={terms} />
      }}
    </Answered>
  )
}

export function BreakEvenBlock({ now, waiting, ...at }: Now & Waiting) {
  return <Answered answer={now} ticker={at.name} {...at} name="Break-even yield rise" limit="instrument" minHeight="20rem">{({ cushion }) => (cushion ? <BreakEven cushion={cushion} /> : waiting)}</Answered>
}

export function PriceBlock({ now, waiting, ...at }: Now & Waiting) {
  return <Answered answer={now} ticker={at.name} {...at} name="Bond price change" limit="instrument" minHeight="20rem">{({ fall }) => (fall ? <PriceChange fall={fall} /> : waiting)}</Answered>
}

export function ImpliedBlock({ now, waiting, ...at }: Now & Waiting) {
  const said = { ...at, ticker: at.name, name: 'Implied 1-year rates', limit: 'instrument', minHeight: 'var(--implied-room)', around: (inside: ReactNode) => <div className={styles.impliedRoom}>{inside}</div> } as const
  return <Answered answer={now} {...said}>{({ implied }) => <Answered answer={implied} {...said}>{(came) => (came ? <Implied {...came} /> : waiting)}</Answered>}</Answered>
}

export function MaturitiesBlock({ now, ...at }: Now) {
  return <Answered answer={now} ticker={at.name} {...at} name="All maturities" limit="instrument" minHeight="24rem">{({ rows, late, kinds }) => <Maturities rows={rows} late={late} of={at.name} date={kinds[0].now.date} />}</Answered>
}

/** Whether shares and bonds moved together: the fund of a country's shares, beside those of its bonds alone. */
export function CorrelationBlock({ name, page, moves, shares, of, bonds, waiting }: Omit<At, 'first'> & Waiting & { moves: Answer<FundMoves>; shares: string; of: string; bonds: readonly string[] }) {
  return (
    <Answered answer={moves} name="Correlation" ticker={name} page={page} limit="instrument">
      {({ link }) => {
        const factors = link?.factors.filter(({ code }) => bonds.includes(code)) ?? []
        const windows = link?.windows.filter(({ key }) => factors.some((factor) => factor.windows[key])) ?? []
        // Who published what stands in for a fund that is not shown is not named.
        const sources = link?.sources.filter(({ of: kind }) => !kind || factors.some(({ standIn }) => standIn?.kind === kind)) ?? []
        return link && windows.length ? <InstrumentPanel meta={`${shares}, a fund of ${of}. Weekly moves, ${link.basis}`} note={sources.length ? <SourceWords sources={sources} /> : undefined}><Correlation {...link} windows={windows} factors={factors} page={page} /></InstrumentPanel> : waiting
      }}
    </Answered>
  )
}
