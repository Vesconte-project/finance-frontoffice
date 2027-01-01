'use client'

import Link from 'next/link'
import { useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import ChartContainer from '@/components/charts/ChartContainer'
import ChartHeadline from '@/components/charts/ChartHeadline'
import { ChartLegend } from '@/components/charts/chartKit'
import { RecountNotes } from '@/components/charts/Recounted'
import { useScrollRuntime } from '@/components/motion/ScrollRuntime'
import { ChoiceControl } from '@/components/instruments/Choice'
import InPlaceOf from '@/components/instruments/InPlaceOf'
import InRoomOf from '@/components/instruments/InRoomOf'
import { LowerPane, MainPane, readLines, useStudyReading, written } from '@/components/instruments/StudyPanes'
import ResearchChapter, { ChapterCard, LeadStat } from '@/components/stocks/research/ResearchChapter'
import { formatInstrumentChange, formatInstrumentDate, formatInstrumentValue } from '@/lib/instruments/format'
import { headlineOf } from '@/lib/instruments/headline'
import { OTHER_RATE } from '@/lib/instruments/rate-sources'
import { RECOUNTED, recountedNote } from '@/lib/instruments/recounted'
import { evened, gapsOf, heldFrom, heldStops, rateBreaksIn, recountsOf, stopsOf, timed, timeOf, type SeriesStop } from '@/lib/instruments/series'
import type { StudyMeasure, StudyView } from '@/lib/instruments/study'
import type { InstrumentChange } from '@/lib/instruments/view'
import styles from './InstrumentHero.module.css'

export type InstrumentHeroProps = {
  /** The chapter's place in the page, where it is not its first. */
  id?: string
  /** The chapter's name: "Price", "Stock market". */
  label: string
  view: StudyView
  /** For a subject that is read by its value: that leads, and the change of the period is said of this, "The rate". */
  level?: string
  /** The same for one whose value needs saying what it is of, right beside it: "over US government bonds". The change is then said without a subject. */
  over?: string
  /** What the change counts, after its period: "with dividends, in euros". Of a subject read by its value, what that is. */
  context?: string
  /** What every reading beside the chart is counted in, where the reader chooses it: "In euros". */
  counted?: ReactNode
  /** Under the change: whose line it is, and what has to be known of it. Each in a `span`. */
  about?: ReactNode
  /** The change, what it counts and `about` are one line where the chapter is wide, so that how much there is to say moves nothing. */
  inLine?: boolean
  /** The figure over the chart, and after it the words under it (`UnderRoom`), as they are known before its line is here, unseen: with them and the chart at its full height the three keep one height, and what has more to say takes it from the chart. */
  leadRoom?: ReactNode
  /** The quiet line at the foot, across from the ranges: who published it, where the tab does not say it for all. */
  note?: ReactNode
  /** Stands beside the chart when it has no reading: the place of those to come. */
  readings?: ReactNode
  /** Stands under the chart's own readings, in the same card: figures without a history to draw. */
  more?: ReactNode
  /** Beside the chapter's name, in the height it has: what changes the line. */
  actions?: ReactNode
  /** Stands in the place of the figure and the chart, as tall as they are: why there is nothing to draw. */
  instead?: ReactNode
  /** The figure over the chart is of the first line alone, and the lines are named under it. */
  firstLeads?: boolean
  /** Of the view that is shown, until the reader chooses another range that it has. */
  defaultRange?: string
  onRange?: (key: string) => void
}

/**
 * The first chapter of an instrument page: the subject over time, and beside it the few
 * readings it is studied by, each with where it stands in its usual range. Pressing a reading
 * draws its history under the subject, on the same dates, as the multiples do on Valuation.
 *
 * Nothing is written on the chart: a day is read by hovering, tapping, or with the arrow keys,
 * in both panes at once.
 *
 * Usage: `<InstrumentHero label="Price" view={view} context="US$ a barrel" defaultRange="5Y" />`
 */
export default function InstrumentHero({ id = 'study', label, view, level, over, context, counted, about, inLine, leadRoom, note, readings, more, actions, instead, firstLeads = false, defaultRange, onRange }: InstrumentHeroProps) {
  const [rangeKey, setRangeKey] = useState('')
  const range = view.ranges.find((item) => item.key === rangeKey) ?? view.ranges.find((item) => item.key === defaultRange) ?? view.ranges[view.ranges.length - 1]
  /** What happened: of the whole subject, or what the range has of its own. */
  const happened = useMemo(() => range.marks ?? { label: 'Events', marks: view.marks ?? [] }, [range, view])
  const [chosen, setChosen] = useState(view.measures[0]?.key ?? '')
  const measure = view.measures.find((item) => item.key === chosen) ?? view.measures[0]
  const pane = useRef<HTMLDivElement>(null), { runtime, reducedMotion } = useScrollRuntime()
  /** On a phone the rows stand under the chart: the pane they draw comes back into view. */
  const choose = (key: string) => {
    setChosen(key)
    const top = pane.current?.getBoundingClientRect().top ?? Infinity
    if (top < 176) runtime.scrollTo(Math.max(0, window.scrollY + top - 220), { smooth: !reducedMotion })
  }

  const drawn = useMemo(() => {
    const series = view.series.map((item) => range.series?.find((own) => own.key === item.key) ?? item)
    const from = timeOf(range.from), lines = series.map((item) => (item.draw === 'steps' ? heldFrom(timed(item.points, -Infinity), range.from, gapsOf(view.gaps ?? [], item.key), recountsOf(item)) : evened(timed(item.points, from), recountsOf(item), [...happened.marks, ...rateBreaksIn(item)].map(({ date }) => timeOf(date)))))
    const gaps = gapsOf(view.gaps ?? [], series[0].key), own = recountsOf(series[0], lines[0]), stops = series[0].draw === 'steps' ? heldStops(lines[0], gaps, own) : stopsOf([lines[0]], gaps, from, own), to = stops[stops.length - 1].time
    return { from, to, lines, stops, recounts: series.map((item, line) => recountsOf(item, lines[line]).filter(({ time }) => time <= to)), rates: [...new Set(series.flatMap((item, line) => rateBreaksIn(item, lines[line]).filter(({ time }) => time <= to).map(({ date }) => date)))].sort() }
  }, [view, range, happened])
  const { from, to, lines, stops, recounts, rates } = drawn, last = stops.length - 1, rest = stops.findLastIndex((at) => !at.gap)
  const marks = useMemo(() => happened.marks.map((item) => ({ ...item, time: timeOf(item.date) })).filter((item) => item.time >= from && item.time <= to), [happened, from, to])
  const { root, stop, mark, reading, clear, read, onKeyDown } = useStudyReading(stops, from, to, marks)
  const spoken = (at: SeriesStop) => `${formatInstrumentDate(at.date)}: ${at.gap ? at.gap.reason : readLines({ view, lines, recounts }, at).map((row) => `${view.series.length > 1 ? `${row.label} ` : ''}${written(row.value, view.unit)}${row.anew ? `, ${RECOUNTED}` : ''}${row.turned ? `, ${OTHER_RATE}` : ''}`).join(', ')}`

  // A range that goes over a new way of counting has no change: its value stands then, never that of a shorter one.
  const led = level || over, counts = range.context ?? context, change = range.changes[0] ?? null, head = headlineOf({ headline: led || !change ? 'level' : 'return', series: firstLeads ? view.series.slice(0, 1) : view.series, range, unit: view.unit })
  const panes = { from, to, reading, measure, onRead: read, onLeave: clear }
  const lead = view.series.length > 1 && !firstLeads
    ? <div className={styles.lines}><ChartHeadline view={head} named />{about ? <span className={styles.about}>{about}</span> : null}</div>
    : led && head ? <LeadStat value={head.rows[0].level} context={<>{[over, head.date && formatInstrumentDate(head.date)].filter(Boolean).join(', ')}{change ? <span className={styles.moved} aria-live="polite">{moved(level, change)}</span> : null}{counts ? <span className={styles.moved}>{counts}</span> : null}{about ? <span className={styles.about}>{about}</span> : null}</>} />
    : !change ? head && <MovedLead inLine={inLine} value={head.rows[0].level} says={[head.date && formatInstrumentDate(head.date), counts]} about={about} />
    : <MovedLead inLine={inLine} value={head?.rows[0]?.level ?? formatInstrumentChange(change)} says={[change.period, counts]} about={about} />
  const chart = (
    <div ref={root} className={styles.root} data-instrument-hero="">
      {firstLeads && view.series.length > 1 ? <ChartLegend items={view.series.map(({ key, label: of }, line) => ({ key, label: of, look: LOOKS[line] }))} /> : null}
      <div className={styles.main} data-alone={!measure || undefined} role="slider" tabIndex={0} aria-label={label} aria-valuemin={0} aria-valuemax={last} aria-valuenow={stop ?? rest} aria-valuetext={`${spoken(reading ?? stops[rest])}${mark ? `. ${mark.label}` : ''}`} onKeyDown={onKeyDown} onBlur={clear} data-swipe-ignore="">
        <ChartContainer className={styles.canvas} loadingText="">
          {({ width, height }) => <MainPane width={width} height={height} view={view} happened={happened.marks.length > 0} lines={lines} marks={marks} mark={mark} log={range.log === true || (!led && change !== null && (head?.rows[0]?.level ?? null) !== null)} dated={!measure} {...panes} />}
        </ChartContainer>
      </div>
      {measure ? (
        <>
          <p className={styles.under}><InRoomOf words={measure.room}>{measure.href ? <Link prefetch={false} href={measure.href}>{measure.name}</Link> : measure.name}</InRoomOf></p>
          <div ref={pane} className={styles.lower} data-swipe-ignore="">
            <ChartContainer className={styles.canvas} loadingText="">
              {({ width, height }) => <LowerPane width={width} height={height} {...panes} measure={measure} />}
            </ChartContainer>
          </div>
        </>
      ) : null}
      <RecountNotes lines={[
        ...view.series.map(({ key, label: of }, line) => ({ key, of: view.series.length > 1 ? of : undefined, from: recounts[line].map(({ date }) => date) })),
        ...(measure ? [{ key: measure.key, of: measure.label, from: recountsOf(measure).filter(({ time }) => time > from && time <= to).map(({ date }) => date) }] : []),
      ]} rates={rates} />
      <div className={styles.foot}>
        <p className={styles.next}>
          {note ? <span>{note}</span> : null}
          {marks.length ? <span><i aria-hidden="true" />{happened.label}</span> : range.marks ? <span>{range.marks.label}</span> : null}
          {view.next ? <span className={view.next.unknown && styles.unknown} aria-hidden={view.next.unknown}>Next: {view.next.label}, <strong>{formatInstrumentDate(view.next.date).replace(/, \d+$/, '')}</strong></span> : null}
        </p>
        <ChoiceControl label="Range" options={view.ranges.map(({ key }) => ({ key, label: key }))} value={range.key} onChange={(key) => { setRangeKey(key); clear(); onRange?.(key) }} analyticsId="instrument_chart_range" />
      </div>
    </div>
  )

  const whole = <div className={styles.whole} data-fits={leadRoom ? '' : undefined}>{leadRoom ? <div className={styles.leadRoom} aria-hidden="true">{leadRoom}</div> : null}{lead}{chart}</div>

  return (
    <ResearchChapter
      id={id}
      label={label}
      actions={actions}
      lead={instead || leadRoom ? null : lead}
      aside={view.measures.length ? (
        <ChapterCard title="Key readings" meta={counted}>
          <ul className={styles.readings} aria-label="Key readings">
            {view.measures.map((item) => (
              <li key={item.key}>
                <button type="button" className={styles.reading} data-long={item.label.length > LONG_LABEL || undefined} aria-pressed={item === measure} onClick={() => choose(item.key)} data-analytics-id="instrument_reading">
                  <strong>{item.label}{item.of ? <small> {formatInstrumentDate(item.of)}</small> : null}</strong>
                  <Place measure={item} />
                  <span className={styles.value}>{formatInstrumentValue(item.points[item.points.length - 1].value, item.unit)}</span>
                </button>
              </li>
            ))}
          </ul>
          {view.measures.map(({ key, label: of, doubt }) => (doubt ? <p key={key} className={styles.doubt}>{of}: {doubt}</p> : null))}
          {view.measures.map(({ key, label: of, place, breaks }) => (!place && breaks ? <p key={key} className={styles.doubt}>{recountedNote(breaks, of)}</p> : null))}
          {view.usualLabel ? <p className={styles.key}><i aria-hidden="true" />{view.usualLabel}</p> : null}
          {more}
        </ChapterCard>
      ) : readings}
    >
      {instead ? <InPlaceOf place={whole}>{instead}</InPlaceOf> : leadRoom ? whole : chart}
    </ResearchChapter>
  )
}

/** The words under the chart, unseen, for the place of those that are on their way. Usage: after the figure, in `leadRoom` and in the place of the whole chapter. */
export const UnderRoom = ({ words }: { words: string }) => <p className={styles.underRoom} data-room={words} />

/** The figure over the chart of a subject that is read by its change, with its period, what it counts and `about`. By itself, for the place of one that is on its way. */
export const MovedLead = ({ inLine, value, says, about }: Pick<InstrumentHeroProps, 'inLine' | 'about'> & { value: string | null; says: readonly (string | null | undefined)[] }) => (
  <LeadStat inLine={inLine} value={value} context={<>{says.filter(Boolean).join(', ')}{about ? <span className={styles.about} data-in-line={inLine || undefined}>{about}</span> : null}</>} />
)

/** How the first three lines are drawn. */
const LOOKS = ['measure', 'ink', 'quiet'] as const

/** A longer name has a line to itself, so that the usual range under it keeps its width. */
const LONG_LABEL = 18

/** "The rate rose 3.1 pts in 10 years", or "Up 3.1 pts in 10 years" where the value says what it is of. */
function moved(subject: string | undefined, { value, unit, decimals, period }: InstrumentChange): string {
  const [text] = formatInstrumentChange({ value: Math.abs(value), unit, decimals }).match(/[\d.].*/) ?? ['']
  if (!subject) return `${/[1-9]/.test(text) ? `${value > 0 ? 'Up' : 'Down'} ${text}` : 'Unchanged'} ${period}`
  return `${subject} ${/[1-9]/.test(text) ? `${value > 0 ? 'rose' : 'fell'} ${text}` : 'is unchanged'} ${period}`
}

/** Where today's value stands: the whole reach as a line, the usual range on it, today as a dot. */
function Place({ measure: { place, points, unit } }: { measure: StudyMeasure }) {
  if (!place) return <span className={styles.place} data-nowhere=""><span className="sr-only">: </span></span>
  const now = points[points.length - 1].value, at = (value: number) => Math.max(0, Math.min(100, ((value - place.low) / (place.high - place.low || 1)) * 100))
  const [low, high] = place.usual ?? [], known = low !== undefined && high !== undefined
  return (
    <span className={styles.place} style={{ '--now': `${at(now)}%`, ...(known ? { '--from': `${at(low)}%`, '--to': `${at(high)}%` } : {}) } as CSSProperties}>
      {known ? <i /> : null}<b />
      {known ? <span className="sr-only">, {now < low ? 'below' : now > high ? 'above' : 'within'} its usual range of {formatInstrumentValue(low, unit)} to {formatInstrumentValue(high, unit)}: </span> : <span className="sr-only">: </span>}
    </span>
  )
}
