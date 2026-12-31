'use client'

import type { ReactNode } from 'react'
import Link from 'next/link'
import SeriesChart from '@/components/charts/SeriesChart'
import Answered from '@/components/instruments/Answered'
import BiggestDaysChart from '@/components/instruments/country/BiggestDaysChart'
import InPlaceOf from '@/components/instruments/InPlaceOf'
import InstrumentHero from '@/components/instruments/InstrumentHero'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import Placed, { type PlacedAt } from '@/components/instruments/Placed'
import RankedBars from '@/components/instruments/RankedBars'
import ResearchChapter, { ChapterCard } from '@/components/stocks/research/ResearchChapter'
import { buttonClass } from '@/components/ui/Button'
import MissingValue from '@/components/ui/MissingValue'
import StatePrompt from '@/components/ui/StatePrompt'
import type { Answer } from '@/lib/instruments/answer'
import { DECISIONS_NOTE, FIGURES, WITHOUT_MARKET, type CountryLatest, type CountrySectors, type CountryStudy, type DecisionMoves, type FigureKey, type MarketDaysAnswer } from '@/lib/instruments/countries'
import { formatInstrumentDate, formatInstrumentValue } from '@/lib/instruments/format'
import { withViewParam } from '@/lib/view-params'
import styles from './Country.module.css'

/**
 * The blocks of a country that have figures, one for each place of `being-built.ts`. Each waits for its own answer, and
 * draws the place that waits (`waiting`) where the answer has nothing for it.
 */
type At = { name: string; /** The address the reader is at. */ page: string; /** The tab's first answer, which says for all of them that a limit is reached. */ first: Promise<Answer<unknown>> }
/** What was here as the page was laid out is given as it is, and is in it from the start. */
type MaybeHere<T> = Promise<Answer<T>> | Answer<T>

/** Two middle moves can differ by less than a tenth. */
const PRECISE = { kind: 'percent', decimals: 2 } as const
const ROOM = 'var(--country-room, 30rem)'
/** What keeps the place of a block that is late or did not come, as tall as the block (`Country.module.css`). */
const inRoom = (of: 'study' | 'latest', inside: ReactNode) => <div className={styles.room} data-of={of}>{inside}</div>

/** The figure of the address over the years, with the newest of every other beside it. */
export function StudyChapter({ name, page, first, study, title, latest, none }: At & { study: MaybeHere<CountryStudy>; title: string; latest: MaybeHere<CountryLatest>; /** It is known to have no figure at all: that is said at once, with nothing to wait for. */ none: boolean }) {
  const around = (label: string, inside: ReactNode, aside?: ReactNode) => <ResearchChapter id="study" label={label} aside={aside}>{inside}</ResearchChapter>
  const card = (chosen: FigureKey | null) => <LatestCard name={name} page={page} first={first} latest={latest} chosen={chosen} />
  if (none) return around(title, <NoFigure name={name} page={page} some={false} />)
  return (
    <Answered answer={study} name={name} ticker={name} page={page} limit="instrument" minHeight={ROOM} around={(inside) => around(title, inRoom('study', inside), card(null))}>
      {({ view, figure, lines, title: label, value, counts, note }) => {
        const readings = lines.length ? card(figure) : undefined
        // No key on it: the list beside the chart stays the same one, with the focus of the reader who pressed a figure.
        return view && value
          ? <InstrumentHero label={label} view={view} level={value.lead} context={counts} about={note} defaultRange="10Y" readings={readings} />
          : around(label, <NoFigure name={lines.length ? label.toLowerCase() : name} page={page} some={lines.length > 0} room={ROOM} />, readings)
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
function LatestCard({ name, page, first, latest, chosen }: At & { latest: MaybeHere<CountryLatest>; chosen: FigureKey | null }) {
  const around = (inside: ReactNode) => <ChapterCard title="Latest figures">{inside}</ChapterCard>
  return (
    <Answered answer={latest} name="Latest figures" ticker={name} page={page} first={first} limit="instrument" minHeight={ROOM} around={(inside) => around(inRoom('latest', inside))}>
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

const Sectors = ({ series, gaps }: Pick<CountrySectors, 'series' | 'gaps'>) => (
  <InstrumentPanel note="Shares of output as published. Farming, building, mining and energy are not in either.">
    <SeriesChart ariaLabel="Share of output by sector" unit={{ kind: 'percent' }} headline="level" named series={series} gaps={gaps} />
  </InstrumentPanel>
)
/** Two sectors of no country. */
const ROOM_SECTORS = (['manufacturing', 'services'] as const).map((key) => ({ key, label: FIGURES[key].label, points: [{ date: '2000', value: 10 }, { date: '2025', value: 60 }] }))
export const SectorsBlock = (at: PlacedAt<CountrySectors>) => <Placed {...at} title="Output by sector" room={<Sectors series={ROOM_SECTORS} gaps={[]} />}>{(came) => <Sectors {...came} />}</Placed>

const Decisions = ({ market, counts, note, rows, largest }: Omit<DecisionMoves, 'sources'>) => (
  <InstrumentPanel title={market} meta={counts} note={note}>
    <h3 className={styles.heading}>Usual move in a day</h3>
    <RankedBars even ariaLabel="Usual move in a day" unit={PRECISE} rows={rows} />
    <h3 className={styles.heading}>Largest on decision days</h3>
    <RankedBars even ariaLabel="Largest on decision days" unit={PRECISE} signed="price" rows={largest} />
  </InstrumentPanel>
)
/** The moves of no market. */
const ROOM_DECISIONS = {
  market: 'Stock market', counts: 'Since Jan 27, 2021, without dividends, in US dollars', note: DECISIONS_NOTE,
  rows: ['Decision days', 'Other days'].map((name) => ({ key: name, name, basis: '40 days', value: 1 })), largest: [1, 2, 3, 4, 5].map((day) => ({ key: `${day}`, name: `Jan ${day}, 2021`, value: 1 })),
}
/** How far the market moves on the days its central bank decides, beside the other days, and the largest of those moves. */
export const DecisionsBlock = (at: PlacedAt<DecisionMoves>) => <Placed {...at} title="Moves on rate decisions" room={<Decisions {...ROOM_DECISIONS} />}>{(came) => <Decisions {...came} />}</Placed>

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
