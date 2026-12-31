'use client'

import type { ReactNode } from 'react'
import Link from 'next/link'
import SeriesChart from '@/components/charts/SeriesChart'
import Answered from '@/components/instruments/Answered'
import BiggestDaysChart from '@/components/instruments/country/BiggestDaysChart'
import InPlaceOf from '@/components/instruments/InPlaceOf'
import InstrumentHero from '@/components/instruments/InstrumentHero'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import RankedBars from '@/components/instruments/RankedBars'
import ResearchChapter, { ChapterCard } from '@/components/stocks/research/ResearchChapter'
import { buttonClass } from '@/components/ui/Button'
import MissingValue from '@/components/ui/MissingValue'
import StatePrompt from '@/components/ui/StatePrompt'
import type { Answer } from '@/lib/instruments/answer'
import { WITHOUT_MARKET, type CountryLatest, type CountrySectors, type CountryStudy, type DecisionMoves, type FigureKey, type MarketDaysAnswer } from '@/lib/instruments/countries'
import { formatInstrumentDate, formatInstrumentValue } from '@/lib/instruments/format'
import { withViewParam } from '@/lib/view-params'
import styles from './Country.module.css'

/**
 * The blocks of a country that have figures, one for each place of `being-built.ts`. Each waits for its own answer, and
 * draws the place that waits (`waiting`) where the answer has nothing for it.
 */
type At = { name: string; /** The address the reader is at. */ page: string; /** The tab's first answer, which says for all of them that a limit is reached. */ first: Promise<Answer<unknown>> }

const STUDY_ROOM = '30rem'
/** Two middle moves can differ by less than a tenth. */
const PRECISE = { kind: 'percent', decimals: 2 } as const

/** The figure of the address over the years, with the newest of every other beside it. */
export function StudyChapter({ name, page, study, title, latest, none }: Omit<At, 'first'> & { study: Promise<Answer<CountryStudy>>; title: string; latest: Promise<Answer<CountryLatest>>; /** It is known to have no figure at all: that is said at once, with nothing to wait for. */ none: boolean }) {
  const around = (label: string, inside: ReactNode, aside?: ReactNode) => <ResearchChapter id="study" label={label} aside={aside}>{inside}</ResearchChapter>
  const card = (chosen: FigureKey | null) => <LatestCard name={name} page={page} first={study} latest={latest} chosen={chosen} />
  if (none) return around(title, <NoFigure name={name} page={page} some={false} />)
  return (
    <Answered answer={study} name={name} ticker={name} page={page} limit="instrument" minHeight={STUDY_ROOM} around={(inside) => around(title, inside, card(null))}>
      {({ view, figure, lines, title: label, value, counts, note }) => {
        const readings = lines.length ? card(figure) : undefined
        // No key on it: the list beside the chart stays the same one, with the focus of the reader who pressed a figure.
        return view && value
          ? <InstrumentHero label={label} view={view} level={value.lead} context={counts} about={note} defaultRange="10Y" readings={readings} />
          : around(label, <NoFigure name={lines.length ? label.toLowerCase() : name} page={page} some={lines.length > 0} room={STUDY_ROOM} />, readings)
      }}
    </Answered>
  )
}

/** `room` is the one kept while its answer was on its way. */
function NoFigure({ name, page, some, room }: { name: string; page: string; some: boolean; room?: string }) {
  return (
    <InstrumentPanel {...(room ? { state: 'notice', minHeight: room } : {})}>
      <StatePrompt id={some ? 'country.figure.none' : 'country.figures.none'} params={{ name }} actions={(copy) => <Link prefetch={false} href={some ? withViewParam(page, 'figure', null) : '/countries'} className={buttonClass({ variant: 'primary', size: 'sm' })} data-analytics-id="country_without_figure">{copy.primary}</Link>} />
    </InstrumentPanel>
  )
}

/** The newest of each figure, with its period and how it is counted. Pressing one draws its years in the chart beside it. */
function LatestCard({ name, page, first, latest, chosen }: At & { latest: Promise<Answer<CountryLatest>>; chosen: FigureKey | null }) {
  const around = (inside: ReactNode) => <ChapterCard title="Latest figures">{inside}</ChapterCard>
  return (
    <Answered answer={latest} name="Latest figures" ticker={name} page={page} first={first} limit="instrument" minHeight="24rem" around={around}>
      {({ rows }) => (rows.length ? around(
        <ul className={styles.latest} aria-label="Latest figures">
          {rows.map(({ key, label, value, unit, of, counts }) => (
            <li key={key}>
              <Link prefetch={false} replace scroll={false} href={withViewParam(page, 'figure', key === 'output' ? null : key)} aria-current={key === chosen ? 'true' : undefined} data-analytics-id="country_figure">
                <strong>{label}</strong>
                <span className={styles.value}>{formatInstrumentValue(value, unit)}</span>
                <small><time>{formatInstrumentDate(of)}</time>{counts ? ` · ${counts}` : null}</small>
              </Link>
            </li>
          ))}
        </ul>,
      ) : null)}
    </Answered>
  )
}

export function SectorsBlock({ sectors, waiting, ...at }: At & { sectors: Promise<Answer<CountrySectors | null>>; waiting: ReactNode }) {
  return (
    <Answered answer={sectors} ticker={at.name} {...at} name="Output by sector" limit="instrument" minHeight="24rem">
      {(came) => (came ? (
        <InstrumentPanel note="Shares of output as published. Farming, building, mining and energy are not in either.">
          <SeriesChart ariaLabel="Share of output by sector" unit={{ kind: 'percent' }} headline="level" named series={came.series} gaps={came.gaps} />
        </InstrumentPanel>
      ) : waiting)}
    </Answered>
  )
}

/** How far the market moves on the days its central bank decides, beside the other days, and the largest of those moves. */
export function DecisionsBlock({ moves, waiting, ...at }: At & { moves: Promise<Answer<DecisionMoves | null>> | Answer<DecisionMoves | null>; waiting: ReactNode }) {
  return (
    <Answered answer={moves} ticker={at.name} {...at} name="Moves on rate decisions" limit="instrument" compact around={(inside) => <InPlaceOf place={waiting}>{inside}</InPlaceOf>}>
      {(came) => (came ? (
        <InstrumentPanel title={came.market} meta={came.counts} note={came.note}>
          <h3 className={styles.heading}>Usual move in a day</h3>
          <RankedBars even ariaLabel="Usual move in a day" unit={PRECISE} rows={came.rows} />
          <h3 className={styles.heading}>Largest on decision days</h3>
          <RankedBars even ariaLabel="Largest on decision days" unit={PRECISE} signed="price" rows={came.largest} />
        </InstrumentPanel>
      ) : waiting)}
    </Answered>
  )
}

/** The market's best and worst days, each with what is known to have come out on it. The last block of its tab: one that comes late pushes nothing that is being read. */
export function DaysBlock({ days, waiting, ...at }: At & { days: Promise<MarketDaysAnswer>; waiting: ReactNode }) {
  const title = 'Largest daily moves'
  return (
    <Answered answer={days} ticker={at.name} {...at} name={title} limit="instrument" compact around={(inside) => <InPlaceOf place={waiting}>{inside}</InPlaceOf>}>
      {(came) => (!came ? waiting : 'missing' in came
        ? <InstrumentPanel><MissingValue variant="label" subject={title} reason={WITHOUT_MARKET[came.missing]} /></InstrumentPanel>
        : <InstrumentPanel title={came.market} meta={came.counts} note={came.notes.join(' ') || undefined}><BiggestDaysChart days={came} unit={came.unit} /></InstrumentPanel>)}
    </Answered>
  )
}
