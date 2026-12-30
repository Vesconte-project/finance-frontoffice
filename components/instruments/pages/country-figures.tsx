'use client'

import { useState, type ReactNode } from 'react'
import SeriesChart from '@/components/charts/SeriesChart'
import Answered from '@/components/instruments/Answered'
import { ChoiceControl } from '@/components/instruments/Choice'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import RankedBars from '@/components/instruments/RankedBars'
import { SourceWords } from '@/components/instruments/SourceLines'
import ResearchChapter from '@/components/stocks/research/ResearchChapter'
import MissingValue from '@/components/ui/MissingValue'
import type { Answer } from '@/lib/instruments/answer'
import { besideCountry, countryFigure, lineFigure, lineNote, NO_FIGURES, NO_FIGURES_HERE, NOT_YET, type Compared, type CountryFigure, type CountryLine, type Known, type LineFigure } from '@/lib/instruments/country-figures'
import type { IndicatorSources } from '@/lib/instruments/indicator'
import styles from './CountryFigures.module.css'

/**
 * The blocks of a country that are read one way (`lib/instruments/country-figures.ts`), and the states that every block of
 * its Property and cost-of-living figures has. Each waits for its own answer and names its own source under it.
 */
export type At = {
  /** The country. */
  name: string
  /** The address the reader is at. */
  page: string
  /** The tab's first answer, which says for all of them that a limit is reached. */
  first?: Promise<Answer<unknown>>
}
export type Came<T> = Answer<Known<T>> | Promise<Answer<Known<T>>>

export const Foot = ({ note, sources }: { note?: string; sources: IndicatorSources }) => <>{note ? <span className={styles.foot}>{note}</span> : null}<SourceWords sources={sources} /></>

/** In the place of figures that there are not: that, and why. `room` is the one kept for a block that came late. */
export const None = ({ subject, reason, why, room, title }: { subject: string; reason: string; why: string; room?: string; title?: string }) => (
  <InstrumentPanel title={title} minHeight={room}>
    <MissingValue variant="label" subject={subject} reason={reason} />
    <p className={styles.none}>{why}</p>
  </InstrumentPanel>
)

/**
 * `answer` is here, or on its way: then the block keeps the room it was given, whatever comes. `waiting` stands in its place
 * while the backend does not know the figure. `heading`: the panel's own, where the chapter over it has another.
 */
export function Block<T>({ answer, title, heading, room, waiting = null, around, children, name, ...at }: At & { answer: Came<T>; title: string; heading?: string; room: string; waiting?: ReactNode; around?: (inside: ReactNode) => ReactNode; children: (data: T) => ReactNode }) {
  const wrap = around ?? ((inside: ReactNode) => inside), late = 'then' in answer
  return (
    <Answered answer={answer} name={title} ticker={name} limit="instrument" minHeight={room} around={around} {...at}>
      {(came) => (came === NOT_YET ? (late ? <div className={styles.waiting} style={{ minHeight: room }}>{waiting}</div> : waiting)
        : came === null ? wrap(<None title={heading} subject={title} reason={NO_FIGURES} why={NO_FIGURES_HERE} room={late ? room : undefined} />) : children(came))}
    </Answered>
  )
}

/** A figure over time, beside the EU where the backend has that. Plain lines: a filled one that does not stand on zero looks like more than it is. */
export function CountryLineBlock({ figure, line, title, room, height, ...at }: At & { figure: LineFigure; line: Came<CountryLine>; waiting: ReactNode; /** Where the chapter over it has another. */ title?: string; room: string; height?: string }) {
  const { title: label, label: called, counts, meta = counts, reference } = lineFigure(figure)
  return (
    <Block answer={line} title={title ? called : label} heading={title} room={room} {...at}>
      {(came) => (
        <InstrumentPanel title={title} meta={meta} note={<Foot note={lineNote(figure, came)} sources={came.sources} />}>
          <SeriesChart ariaLabel={label} series={came.series} unit={came.unit} gaps={came.gaps} headline="level" named fill="none" domain={came.domain} reference={reference} height={height} />
        </InstrumentPanel>
      )}
    </Block>
  )
}

const OTHERS = 'Other countries', OTHERS_ROOM = '34rem'
/** Names too long to stand side by side on a phone fold into a list. */
const isLong = (figures: readonly CountryFigure[]) => figures.reduce((sum, figure) => sum + countryFigure(figure).label.length, 0) > 48
const optionsOf = (figures: readonly CountryFigure[]) => figures.map((figure) => ({ key: figure, label: countryFigure(figure).label }))

/** The country against others, one measure at a time; every bar is held against the line of the page's own country. Only the measures that the backend answers are offered. */
export function OtherCountriesChapter({ id, tab, measures, compared, waiting, name, unplaced, ...at }: At & { /** The country of the page. */ id: string; /** The tab the others open on. */ tab?: string; measures: readonly CountryFigure[]; compared: Came<Compared>; /** The whole chapter as it waits. */ waiting: ReactNode; /** The page has said already that its country has no figure of these. */ unplaced?: true }) {
  const [chosen, choose] = useState<CountryFigure>(measures[0]), long = isLong(measures)
  const chapter = (inside: ReactNode, actions?: ReactNode) => <ResearchChapter id="others" label={OTHERS} actions={actions}>{inside}</ResearchChapter>
  return (
    <Answered
      answer={compared} name={OTHERS} ticker={name} limit="instrument" minHeight={OTHERS_ROOM} around={chapter} {...at}
      waits={chapter(<InstrumentPanel state="loading" minHeight={OTHERS_ROOM} />, <ChoiceControl label="Measure" value={chosen} onChange={choose} options={optionsOf(measures)} listed={long} waits disabled={Object.fromEntries(measures.map((figure) => [figure, 'Loading']))} />)}
    >
      {(came) => {
        if (came === NOT_YET) return waiting
        const room = 'then' in compared ? OTHERS_ROOM : undefined
        if (came === null) return chapter(<None subject={OTHERS} reason={NO_FIGURES} why="None of the sources used here compares countries on this." room={room} />)
        const { figure, answer } = came.find((one) => one.figure === chosen) ?? came[0], { label, counts, signed } = countryFigure(figure)
        return chapter(
          <Answered key={figure} answer={answer} name={label} ticker={name} limit="instrument" minHeight={OTHERS_ROOM} {...at}>
            {(by) => {
              const { own, rows, note } = besideCountry(figure, by, id, unplaced ? null : name, tab)
              return (
                <InstrumentPanel meta={counts} note={<Foot note={note} sources={by.sources} />}>
                  <RankedBars ariaLabel={`${label} by country`} unit={by.unit} rows={rows} signed={signed && 'neutral'} reference={own ? { value: own.value, label: own.name } : undefined} flows wide={16} />
                </InstrumentPanel>
              )
            }}
          </Answered>,
          <ChoiceControl label="Measure" value={figure} onChange={choose} options={optionsOf(came.map((one) => one.figure))} listed={long} />,
        )
      }}
    </Answered>
  )
}
