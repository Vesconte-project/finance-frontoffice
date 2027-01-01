'use client'

import type { ReactNode } from 'react'
import ChoiceLink from '@/components/ui/ChoiceLink'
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
import type { StudyView } from '@/lib/instruments/study'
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
type LatestRow = CountryLatest['rows'][number]
const Latest = ({ rows, page, chosen }: { rows: readonly LatestRow[]; page: string; chosen: FigureKey | null }) => (
  <ul className={styles.latest} aria-label="Latest figures">
    {rows.map(({ key, label, value, unit, of, counts }) => (
      <li key={key}>
        <ChoiceLink chooses="figure" prefetch={false} replace scroll={false} href={withViewParam(page, 'figure', key === 'output' ? null : key)} aria-current={key === chosen ? 'true' : undefined} data-analytics-id="country_figure">
          <strong>{label}</strong>
          <span className={styles.value}>{formatInstrumentValue(value, unit)}</span>
          <small><time>{formatInstrumentDate(of)}</time>{counts ? ` · ${counts}` : null}</small>
        </ChoiceLink>
      </li>
    ))}
  </ul>
)
/** Every figure of the list, of no country, counted in words as long as those of most: which of them take a second line depends on the width and on the letters of the reader's screen. */
const ROOM_LATEST: readonly LatestRow[] = ([
  ['output', '2025', 'US dollars of each year'], ['growth', '2025', 'Change in a year, after inflation'], ['inflation', '2026-11', FIGURES.inflation.counts], ['unemployment', '2025', 'Share of the labour force, ILO estimate'],
  ['policy_rate', '2026-12-21', 'Central bank policy rate'], ['ten_year_yield', '2026-11', `${FIGURES.ten_year_yield.counts}, average of the month`], ['house_prices', '2026-Q3', 'Change in 12 months, after inflation'], ['government_debt', '2026-Q2', 'Share of output, at face value'], ['household_debt', '2026-Q2', 'Share of output, at market value'],
  ['debt_service', '2026-Q2', FIGURES.debt_service.counts], ['current_account', '2025', 'Share of output'], ['population', '2025', FIGURES.population.counts],
] as const).map(([key, of, counts]) => ({ key, label: FIGURES[key].label, ...(key === 'output' ? { value: 300e9, unit: { kind: 'money-compact', currency: 'USD' } } : key === 'population' ? { value: 10e6, unit: { kind: 'count' } } : { value: 10.5, unit: { kind: 'percent' } }), of, counts }))

/** The first chapter of a figure, with the words and the length of most countries', of no country. */
function roomOf(asked: FigureKey): { level: string; context: string; view: StudyView } {
  const { label, counts } = FIGURES[asked], like = ROOM_LATEST.find(({ key }) => key === asked), unit = like?.unit ?? { kind: 'percent' }
  const range = (key: string) => ({ key, from: '2016', changes: [{ series: asked, value: -10.5, unit: 'points' as const, decimals: 1, tone: 'neutral' as const, period: 'since Q1 1960' }] })
  return { level: label, context: like?.counts ?? counts, view: { series: [{ key: asked, label, points: [{ date: '2016', value: 0 }, { date: like?.of ?? '2026-11', value: like?.value ?? 10.5 }] }], unit, ranges: ['5Y', '10Y', 'All'].map(range), measures: [] } }
}

/** The figure of the address over the years, with the newest of every other beside it. */
export function StudyChapter({ name, page, first, study, asked, latest, lines }: At & { study: MaybeHere<CountryStudy>; /** The figure of the address. */ asked: FigureKey; latest: MaybeHere<CountryLatest>; /** The figures it is known to have, null while that is not known. One with none says so at once, with nothing to wait for. */ lines: readonly FigureKey[] | null }) {
  // The chapter itself, unseen: its words take as many lines, and its chart is as tall.
  const around = (label: string, inside: ReactNode, aside?: ReactNode) => <InstrumentHero label={label} {...roomOf(asked)} readings={aside} instead={inside} />
  const card = (chosen: FigureKey | null, known = lines) => {
    const list = <LatestCard name={name} page={page} first={first} latest={latest} lines={known} chosen={chosen} />
    // The line can say which figures there are only once it comes, and the list then has their room alone. Beside the chart the chapter keeps the height it had.
    return lines || 'state' in latest ? list : <div className={styles.latestRoom}><div aria-hidden="true"><ChapterCard title="Latest figures"><Latest rows={ROOM_LATEST} page={page} chosen={null} /></ChapterCard></div>{list}</div>
  }
  if (lines && !lines.length) return <ResearchChapter id="study" label="Economy"><NoFigure name={name} page={page} some={false} /></ResearchChapter>
  return (
    <Answered answer={study} name={name} ticker={name} page={page} limit="instrument" around={(inside) => around(FIGURES[asked].title ?? FIGURES[asked].label, inside, card(null))}>
      {({ view, figure, lines: known, title: label, value, counts, note }) => {
        const readings = known.length ? card(figure, known) : undefined
        // No key on it: the list beside the chart stays the same one, with the focus of the reader who pressed a figure.
        return view && value
          ? <InstrumentHero label={label} view={view} level={value.lead} context={counts} about={note} readings={readings} />
          : around(label, <NoFigure name={known.length ? label.toLowerCase() : name} page={page} some={known.length > 0} />, readings)
      }}
    </Answered>
  )
}

function NoFigure({ name, page, some }: { name: string; page: string; some: boolean }) {
  return (
    <InstrumentPanel state={some ? 'notice' : undefined}>
      <StatePrompt id={some ? 'country.figure.none' : 'country.figures.none'} params={{ name }} actions={(copy) => <ChoiceLink chooses="figure" prefetch={false} href={some ? withViewParam(page, 'figure', null) : '/countries'} className={buttonClass({ variant: 'primary', size: 'sm' })} data-analytics-id="country_without_figure">{copy.primary}</ChoiceLink>} />
    </InstrumentPanel>
  )
}

/** The newest of each figure, with its period and how it is counted. Pressing one draws its years in the chart beside it. Late, it keeps the place of the figures the country is known to have (`lines`), or of all of them, as `Placed` does. */
function LatestCard({ name, page, first, latest, lines, chosen }: At & { latest: MaybeHere<CountryLatest>; lines: readonly FigureKey[] | null; chosen: FigureKey | null }) {
  const around = (inside: ReactNode) => <ChapterCard title="Latest figures">{'state' in latest ? inside : <InPlaceOf place={<Latest rows={ROOM_LATEST.filter(({ key }) => !lines || lines.includes(key))} page={page} chosen={null} />}>{inside}</InPlaceOf>}</ChapterCard>
  return <Answered answer={latest} name="Latest figures" ticker={name} page={page} first={first} limit="instrument" around={around}>{({ rows }) => (rows.length ? around(<Latest rows={rows} page={page} chosen={chosen} />) : null)}</Answered>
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
