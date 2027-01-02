'use client'

import { Fragment, useMemo, useState, type ReactNode } from 'react'
import ChartFrame, { ChartPlot } from '@/components/stocks/research/ChartFrame'
import FilterChip from '@/components/ui/FilterChip'
import SegmentedControl from '@/components/ui/SegmentedControl'
import { labelPosition } from '@/lib/chart-labels'
import type { EventDetail } from '@/lib/event-details'
import EventNotes from '@/components/ui/EventNotes'
import TimeLeft from '@/components/ui/TimeLeft'
import { EVENT_CATEGORY_LABEL, type EventMarker, type EventMarkerCategory } from '@/lib/event-markers'
import {
  TIMELINE_RANGES,
  laneY,
  timelineGeometry,
  type PlacedEvent,
  type TimelineClose,
  type TimelineGeometry,
  type TimelineRange,
} from '@/lib/event-timeline'
import styles from './EventTimeline.module.css'

const WIDE = { width: 1000, height: 330 }
const COMPACT = { width: 600, height: 460 }
/** Two markers closer than this many CSS pixels stack instead of overlapping. */
const MARKER_GAP_PX = 22
const CATEGORIES: EventMarkerCategory[] = ['earnings', 'dividends', 'company']

/**
 * The company's price over a chosen window with its events on the days they
 * happened, and what is still to come after today. A marker is a button: choosing
 * one reads it beside the chart, or below it on a narrow screen.
 */
export default function EventTimeline({
  ticker,
  closes,
  events: all,
  today,
  now,
  details,
  side,
  about = null,
}: {
  ticker: string
  closes: TimelineClose[]
  events: EventMarker[]
  today: string
  /** The instant at which the server wrote the page. */
  now: number
  /** What each event can say beyond its title, keyed by event id. */
  details: Record<string, EventDetail>
  /** Shown at the top of the side column: the next results. */
  side?: ReactNode
  /** The event that `side` is about: what happened to its day is not said twice. */
  about?: string | null
}) {
  const [range, setRange] = useState<TimelineRange>('2Y')
  const [shown, setShown] = useState<EventMarkerCategory | 'all'>('all')
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const ofKind = useMemo(() => (shown === 'all' ? all : all.filter((event) => event.category === shown)), [all, shown])
  const geometries = useMemo(() => {
    const build = (box: { width: number; height: number }, pixels: number) => timelineGeometry({
      closes,
      events: ofKind,
      range,
      today,
      width: box.width,
      height: box.height,
      gap: MARKER_GAP_PX * (box.width / pixels),
    })
    return { wide: build(WIDE, 900), compact: build(COMPACT, 360) }
  }, [closes, ofKind, range, today])
  const { wide, compact } = geometries

  // Counts per kind in the chosen window, whatever kind is shown.
  const counts = useMemo(() => {
    const inWindow = timelineGeometry({ closes: [], events: all, range, today, width: 1, height: 1, gap: 0 }).events
    const byCategory = new Map<EventMarkerCategory, number>()
    for (const event of inWindow) byCategory.set(event.category, (byCategory.get(event.category) ?? 0) + 1)
    return { total: inWindow.length, byCategory }
  }, [all, range, today])

  const events = wide.events
  // Default reading: the next event to come, else the latest one.
  const fallback = events.find((event) => event.state === 'to_come') ?? events.at(-1) ?? null
  const selected = events.find((event) => event.id === selectedId) ?? fallback

  const plot = (geometry: TimelineGeometry, variant: 'wide' | 'compact') => (
    <ChartPlot
      box={{ width: geometry.width, height: geometry.height }}
      variant={variant}
      labels={<Labels geometry={geometry} selectedId={selected?.id ?? null} onSelect={setSelectedId} />}
    >
      <Drawing geometry={geometry} selectedId={selected?.id ?? null} />
    </ChartPlot>
  )

  return (
    <div className={styles.timeline} data-event-timeline="">
      <div className={styles.main}>
        <div className={styles.controls}>
          <div className={styles.chips} role="group" data-one-of="" aria-label="Kinds of event shown">
            <FilterChip label="All" active={shown === 'all'} onClick={() => setShown('all')} trailing={<span className={styles.count}>{counts.total}</span>} />
            {CATEGORIES.filter((category) => counts.byCategory.get(category)).map((category) => (
              <FilterChip
                key={category}
                label={EVENT_CATEGORY_LABEL[category]}
                active={shown === category}
                onClick={() => setShown(shown === category ? 'all' : category)}
                leading={<i className={styles.dot} data-category={category} aria-hidden="true" />}
                trailing={<span className={styles.count}>{counts.byCategory.get(category)}</span>}
              />
            ))}
          </div>
          <SegmentedControl options={TIMELINE_RANGES} value={range} onChange={setRange} ariaLabel="Time shown" analyticsId="events-timeline-range" />
        </div>
        <ChartFrame ariaLabel={`${ticker}'s price with its events, ${range === '1Y' ? 'over the last year' : `over the last ${range.slice(0, -1)} years`}, and what is still to come`}>
          {plot(wide, 'wide')}
          {plot(compact, 'compact')}
        </ChartFrame>
      </div>
      <aside className={styles.side} aria-label="Next results and the chosen event">
        {/* `side` usually comes from a server component; a keyed wrapper keeps React from asking for a key on it. */}
        <Fragment key="side">{side}</Fragment>
        {selected ? <Reading event={selected} detail={details[selected.id]} now={now} said={selected.id === about} /> : (
          <p className={styles.empty}>No events{shown === 'all' ? '' : ' of this kind'} in this window.</p>
        )}
      </aside>
    </div>
  )
}

function Drawing({ geometry, selectedId }: { geometry: TimelineGeometry; selectedId: string | null }) {
  const { width, height, plotTop, todayX } = geometry
  const bottom = height - 22
  return (
    <>
      <defs>
        <linearGradient id={`fill-${width}`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" className={styles.fillTop} />
          <stop offset="100%" className={styles.fillBottom} />
        </linearGradient>
      </defs>
      {/* Lanes for the markers, above the price. */}
      <line x1={0} x2={width} y1={plotTop - 4} y2={plotTop - 4} className={styles.laneRule} />
      {/* What is still to come: right of today. */}
      <rect x={todayX} y={0} width={Math.max(0, width - todayX)} height={bottom} className={styles.future} />
      {geometry.ticks.map((tick) => (
        <line key={`${tick.x}-${tick.label}`} x1={tick.x} x2={tick.x} y1={plotTop} y2={bottom} className={styles.tick} />
      ))}
      {geometry.area ? <path d={geometry.area} fill={`url(#fill-${width})`} className={styles.area} /> : null}
      {geometry.line ? <path d={geometry.line} className={styles.line} /> : null}
      <line x1={todayX} x2={todayX} y1={0} y2={bottom} className={styles.today} />
      <line x1={0} x2={width} y1={bottom} y2={bottom} className={styles.base} />
      {geometry.events.map((event) => (
        <line
          key={event.id}
          x1={event.x}
          x2={event.x}
          y1={laneY(geometry, event.level)}
          y2={event.y ?? bottom}
          className={styles.stem}
          data-category={event.category}
          data-selected={event.id === selectedId ? 'true' : undefined}
          data-state={event.state}
        />
      ))}
      {/* The day that the chosen event had, and that passed without it. */}
      {geometry.events.filter((event) => event.id === selectedId && event.passedX !== null).map((event) => (
        <g key={`${event.id}-passed`} className={styles.passed} data-category={event.category} data-timeline-passed="">
          <line x1={event.passedX!} x2={event.x} y1={laneY(geometry, event.level)} y2={laneY(geometry, event.level)} />
          <circle cx={event.passedX!} cy={laneY(geometry, event.level)} r={4} />
        </g>
      ))}
      {geometry.events.filter((event) => event.y !== null).map((event) => (
        <circle key={`${event.id}-at`} cx={event.x} cy={event.y!} r={3} className={styles.touch} data-category={event.category} data-selected={event.id === selectedId ? 'true' : undefined} />
      ))}
    </>
  )
}

function Labels({ geometry, selectedId, onSelect }: { geometry: TimelineGeometry; selectedId: string | null; onSelect: (id: string) => void }) {
  const box = { width: geometry.width, height: geometry.height }
  return (
    <>
      {geometry.ticks.map((tick) => (
        <span key={`${tick.x}-${tick.label}`} className={styles.tickLabel} style={labelPosition(box, tick.x, geometry.height - 10, 'middle', 'middle')}>
          {tick.label}
        </span>
      ))}
      <span className={styles.todayLabel} data-left={geometry.todayOnLeft || undefined} style={labelPosition(box, geometry.todayX, geometry.plotTop + 4, geometry.todayOnLeft ? 'end' : 'start', 'start')}>Today</span>
      {geometry.events.map((event) => (
        <button
          key={event.id}
          type="button"
          className={styles.marker}
          data-category={event.category}
          data-state={event.state}
          data-selected={event.id === selectedId ? 'true' : undefined}
          aria-pressed={event.id === selectedId}
          style={labelPosition(box, event.x, laneY(geometry, event.level), 'middle', 'middle')}
          onClick={() => onSelect(event.id)}
          aria-label={`${event.what}, ${event.words.line}: ${event.title}`}
        >
          <span aria-hidden="true" />
        </button>
      ))}
    </>
  )
}

function Reading({ event, detail, now, said }: { event: PlacedEvent; detail?: EventDetail; now: number; said: boolean }) {
  return (
    <div className={styles.reading} data-category={event.category} data-timeline-reading="" aria-live="polite">
      <div className={styles.readingHead}>
        <i className={styles.dot} data-category={event.category} aria-hidden="true" />
        <span className={styles.readingKind}>{event.what}</span>
        {event.left ? <TimeLeft when={event.left} now={now} className={styles.badge} /> : null}
      </div>
      <p className={styles.readingTitle}>{event.title}</p>
      <time className={styles.readingDate} dateTime={event.words.stamp}>{event.words.line}</time>
      <EventNotes words={said ? { ...event.words, change: null, lastDay: null } : event.words} line />
      {event.words.technical ? <p className={styles.technical}>{event.words.technical}</p> : null}
      {detail?.facts.length ? (
        <dl className={styles.facts} data-timeline-facts="">
          {detail.facts.map((fact) => (
            <div key={fact.label} data-wide={fact.wide}>
              <dt>{fact.label}</dt>
              <dd>{fact.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {detail?.documents.length ? (
        <ul className={styles.documents}>
          {detail.documents.map((document) => (
            <li key={document.url}>
              <a href={document.url} target="_blank" rel="noreferrer">{document.label} ↗</a>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
