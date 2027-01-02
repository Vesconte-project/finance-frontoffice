'use client'

import { useState, type ReactNode } from 'react'
import SeriesChart from '@/components/charts/SeriesChart'
import Answered from '@/components/instruments/Answered'
import { ChoiceControl } from '@/components/instruments/Choice'
import InPlaceOf from '@/components/instruments/InPlaceOf'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import RankedBars from '@/components/instruments/RankedBars'
import { SourceWords } from '@/components/instruments/SourceLines'
import ResearchChapter from '@/components/stocks/research/ResearchChapter'
import MissingValue from '@/components/ui/MissingValue'
import type { Answer } from '@/lib/instruments/answer'
import { besideCountry, countryFigure, lineFigure, lineNote, NO_FIGURES, NO_FIGURES_HERE, NOT_YET, type ByCountry, type Compared, type CountryFigure, type CountryLine, type Known, type LineFigure } from '@/lib/instruments/country-figures'
import { OWN, roomCountries, roomLine } from '@/lib/instruments/country-rooms'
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

/** In the place of figures that there are not: that, and why. */
export const None = ({ subject, reason, why, title }: { subject: string; reason: string; why: string; title?: string }) => (
  <InstrumentPanel title={title}>
    <MissingValue variant="label" subject={subject} reason={reason} />
    <p className={styles.none}>{why}</p>
  </InstrumentPanel>
)

/** The place of a block that comes late: `room` is the block itself, unseen, drawn from figures of no country (`country-rooms.ts`). */
export const inPlaceOf = (answer: Came<unknown>, room: ReactNode, inside: ReactNode) => ('then' in answer ? <InPlaceOf place={room}>{inside}</InPlaceOf> : inside)

/**
 * `answer` is here, or on its way: then the block keeps the place of `room`, whatever comes. `waiting` stands in its place
 * while the backend does not know the figure. `heading`: the panel's own, where the chapter over it has another.
 * `chapter`: what stands around the block, which `waiting` has too; `unseen`, it is a second one on the page.
 */
export function Block<T>({ answer, title, heading, room, waiting = null, chapter, children, name, ...at }: At & { answer: Came<T>; title: string; heading?: string; room: ReactNode; /** What stands there until it is known, where that is not a panel that loads. */ waits?: ReactNode; waiting?: ReactNode; chapter?: (inside: ReactNode, unseen?: true) => ReactNode; children: (data: T) => ReactNode }) {
  const inPlace = (inside: ReactNode) => inPlaceOf(answer, room, inside), around = (inside: ReactNode) => (chapter ? chapter(inPlace(inside)) : inPlace(inside))
  return (
    <Answered answer={answer} name={title} ticker={name} limit="instrument" around={around} {...at}>
      {(came) => (came === NOT_YET ? (chapter ? inPlaceOf(answer, chapter(room, true), waiting) : inPlace(waiting))
        : around(came === null ? <None title={heading} subject={title} reason={NO_FIGURES} why={NO_FIGURES_HERE} /> : children(came)))}
    </Answered>
  )
}

type Look = { figure: LineFigure; /** Where the chapter over it has another. */ title?: string; height?: string }
const Line = ({ figure, title, height, came }: Look & { came: CountryLine }) => {
  const { title: label, counts, meta = counts, reference } = lineFigure(figure)
  return (
    <InstrumentPanel title={title} meta={meta} note={<Foot note={lineNote(figure, came)} sources={came.sources} />}>
      <SeriesChart ariaLabel={label} series={came.series} unit={came.unit} gaps={came.gaps} headline="level" named fill="none" domain={came.domain} reference={reference} height={height} />
    </InstrumentPanel>
  )
}
/** A figure over time, beside the EU where the backend has that. Plain lines: a filled one that does not stand on zero looks like more than it is. */
export function CountryLineBlock({ figure, line, title, height, ...at }: At & Look & { line: Came<CountryLine>; waiting: ReactNode }) {
  const { title: label, label: called } = lineFigure(figure), look = { figure, title, height }
  return <Block answer={line} title={title ? called : label} heading={title} room={<Line {...look} came={roomLine(figure)} />} {...at}>{(came) => <Line {...look} came={came} />}</Block>
}
/** The same as it waits, where it is not known yet whether the page has the block at all. */
export const CountryLineRoom = (look: Look) => <InPlaceOf place={<Line {...look} came={roomLine(look.figure)} />}><InstrumentPanel state="loading" /></InPlaceOf>

const OTHERS = 'Other countries'
/** Names too long to stand side by side on a phone fold into a list. */
const isLong = (figures: readonly CountryFigure[]) => figures.reduce((sum, figure) => sum + countryFigure(figure).label.length, 0) > 48
const optionsOf = (figures: readonly CountryFigure[]) => figures.map((figure) => ({ key: figure, label: countryFigure(figure).label }))

const Countries = ({ figure, by, id, name, tab, unseen }: { figure: CountryFigure; by: ByCountry; id: string; name: string | null; tab?: string; /** The countries are not real ones, and have no page. */ unseen?: true }) => {
  const { label, counts, signed } = countryFigure(figure), { own, rows, note } = besideCountry(figure, by, id, name, tab)
  return (
    <InstrumentPanel meta={counts} note={<Foot note={note} sources={by.sources} />}>
      <RankedBars ariaLabel={`${label} by country`} unit={by.unit} rows={unseen ? rows.map((row) => ({ ...row, href: undefined })) : rows} signed={signed && 'neutral'} reference={own ? { value: own.value, label: own.name } : undefined} flows wide={16} />
    </InstrumentPanel>
  )
}

/** The country against others, one measure at a time; every bar is held against the line of the page's own country. Only the measures that the backend answers are offered. */
export function OtherCountriesChapter({ id, tab, measures, compared, waiting, name, unplaced, ...at }: At & { /** The country of the page. */ id: string; /** The tab the others open on. */ tab?: string; measures: readonly CountryFigure[]; compared: Came<Compared>; /** The whole chapter as it waits. */ waiting: ReactNode; /** The page has said already that its country has no figure of these. */ unplaced?: true }) {
  const [chosen, choose] = useState<CountryFigure>(measures[0]), long = isLong(measures)
  const inPlace = (inside: ReactNode, figure = chosen) => inPlaceOf(compared, <Countries figure={figure} by={roomCountries(figure)} id={unplaced ? '' : OWN} name={null} unseen />, inside)
  const chapter = (inside: ReactNode, actions?: ReactNode) => <ResearchChapter id="others" label={OTHERS} actions={actions}>{inside}</ResearchChapter>
  return (
    <Answered
      answer={compared} name={OTHERS} ticker={name} limit="instrument" around={(inside) => chapter(inPlace(inside))} {...at}
      waits={chapter(inPlace(<InstrumentPanel state="loading" />), <ChoiceControl label="Measure" value={chosen} onChange={choose} options={optionsOf(measures)} listed={long} waits disabled={Object.fromEntries(measures.map((figure) => [figure, 'Loading']))} />)}
    >
      {(came) => {
        if (came === NOT_YET) return waiting
        if (came === null) return chapter(inPlace(<None subject={OTHERS} reason={NO_FIGURES} why="None of the sources used here compares countries on this." />))
        const { figure, answer } = came.find((one) => one.figure === chosen) ?? came[0]
        return chapter(
          <Answered key={figure} answer={answer} name={countryFigure(figure).label} ticker={name} limit="instrument" around={(inside) => inPlace(inside, figure)} {...at}>
            {(by) => inPlace(<Countries figure={figure} by={by} id={id} name={unplaced ? null : name} tab={tab} />, figure)}
          </Answered>,
          <ChoiceControl label="Measure" value={figure} onChange={choose} options={optionsOf(came.map((one) => one.figure))} listed={long} />,
        )
      }}
    </Answered>
  )
}
