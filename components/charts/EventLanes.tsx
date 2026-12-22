'use client'

import { useCallback, useState, type KeyboardEvent, type ReactNode } from 'react'
import Link from 'next/link'
import ChartContainer from '@/components/charts/ChartContainer'
import { Reading, useDismiss } from '@/components/charts/chartKit'
import ShowAll from '@/components/instruments/ShowAll'
import SegmentedControl from '@/components/ui/SegmentedControl'
import MissingValue from '@/components/ui/MissingValue'
import { formatDayMonth, formatDayRange, formatFullDay, formatWeekdayDay } from '@/lib/format-date'
import type { EventLane, LaneEvent } from '@/lib/instruments/charts-time'
import type { Late } from '@/lib/instruments/rows'
import { scaleOf, stackLane } from '@/lib/instruments/charts-time-geometry'
import { timeOf, timeTicks } from '@/lib/instruments/series'
import styles from './EventLanes.module.css'

const DAY = 86_400_000
const ROW = 26
/** What an agenda opens with: the days ahead, and events behind. */
const AHEAD = 14, BEHIND = 4
const monday = (time: number) => time - ((new Date(time).getUTCDay() + 6) % 7) * DAY
/** Earlier than today, or out already on the day itself. */
const isPast = (event: LaneEvent, now: number) => timeOf(event.date) < now || event.out === true
/** Major titles are bolder, so wider. */
const widthOf = (event: LaneEvent) => event.title.length * (event.major ? 7 : 6.6)
const day = (time: number) => new Date(time).toISOString().slice(0, 10)

/**
 * Dated events on one line of days, a lane for each kind: past ones hollow, coming ones
 * filled, today between them. A title stands beside its mark where it fits; the others
 * wait for hover, focus or a tap. Days are the smallest step.
 *
 * Narrow (under 44rem): an agenda, because a 90-day line on a phone gives a day three pixels.
 * The next two weeks by week (or the next event, when it is later), each with its lane and
 * its figures written out, then the last four past ones with their years. "Show all" opens
 * the rest of the days asked for.
 *
 * Reading: one tab stop, arrows move by date. An event with a page is a link.
 *
 * Usage: `<EventLanes ariaLabel="Dated events" lanes={lanes} events={events} from="2026-11-18" to="2027-02-16" today="2026-12-18" />`
 */
export default function EventLanes({ lanes, events, from, to, today, ariaLabel, spans = [], span: givenSpan }: {
  lanes: readonly EventLane[]
  /** By date, oldest first. */
  events: readonly LaneEvent[]
  /** First and last day drawn. */
  from: string
  to: string
  today: string
  ariaLabel: string
  /** Shorter windows inside the same days: "4 weeks". The first is shown first. */
  spans?: readonly { key: string; from: string; to: string }[]
  /** The window shown, when the page holds that choice and draws its control. A phone's agenda has none. */
  span?: string
}) {
  const [spanKey, setSpanKey] = useState(spans[0]?.key ?? '')
  const [active, setActive] = useState<string | null>(null)
  const clear = useCallback(() => setActive(null), [setActive])
  const ref = useDismiss<HTMLDivElement>(active !== null, clear)
  const span = spans.find((item) => item.key === (givenSpan ?? spanKey)) ?? { from, to }
  const start = timeOf(span.from), end = timeOf(span.to), now = timeOf(today)
  const shown = events.filter((event) => timeOf(event.date) >= start && timeOf(event.date) <= end)
  const laneName = (key: string) => lanes.find((lane) => lane.key === key)?.label ?? key
  const nextUp = shown.find((event) => !isPast(event, now)) ?? shown.at(-1)
  const stopKey = active ?? nextUp?.key

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') return clear()
    const key = (event.target as Element).closest('[data-event]')?.getAttribute('data-event')
    const at = shown.findIndex((item) => item.key === key)
    if (at === -1) return
    const next = { ArrowRight: at + 1, ArrowDown: at + 1, ArrowLeft: at - 1, ArrowUp: at - 1, Home: 0, End: shown.length - 1 }[event.key]
    if (next === undefined) return
    event.preventDefault()
    ref.current?.querySelector<HTMLElement>(`[data-event="${CSS.escape(shown[Math.max(0, Math.min(shown.length - 1, next))].key)}"]`)?.focus()
  }

  // Rows are decided once the width is known; the plot's height follows the busiest day of each lane.
  const busiest = lanes.map((lane) => {
    const days = new Map<string, number>()
    shown.forEach((event) => { if (event.lane === lane.key) days.set(event.date, (days.get(event.date) ?? 0) + 1) })
    return Math.max(1, ...days.values())
  })
  const crowded = lanes.map((lane) => shown.filter((event) => event.lane === lane.key).length)
  const rows = lanes.map((_, index) => Math.max(busiest[index], crowded[index] > 12 ? 3 : crowded[index] > 3 ? 2 : 1))
  const tops = rows.map((_, index) => 26 + rows.slice(0, index).reduce((sum, count) => sum + count * ROW + 14, 0))
  const height = 26 + rows.reduce((sum, count) => sum + count * ROW + 14, 0)

  return (
    <div className={styles.root}>
      {givenSpan === undefined && spans.length > 1 ? (
        <SegmentedControl options={spans.map((item) => item.key)} value={spanKey} onChange={(key) => { setSpanKey(key); clear() }} ariaLabel="Days shown" analyticsId="event_lanes_span" className={styles.spans} />
      ) : null}

      <div className={styles.wide}>
        <div className={styles.laneNames} aria-hidden="true">
          {lanes.map((lane, index) => <span key={lane.key} style={{ top: tops[index], height: rows[index] * ROW }}>{lane.label}</span>)}
        </div>
        <div ref={ref} className={styles.plot} style={{ height }} role="group" aria-label={ariaLabel} onKeyDown={onKeyDown} onBlur={clear} onPointerLeave={(event) => { if (event.pointerType === 'mouse') clear() }}>
          <ChartContainer className={styles.container} loadingText="">
            {({ width }) => {
              const x = scaleOf(start, end, 8, width - 8)
              const placed = lanes.flatMap((lane, index) => stackLane(
                shown.filter((event) => event.lane === lane.key).map((event) => ({ key: event.key, x: x(timeOf(event.date)), width: widthOf(event) + 8, major: event.major })),
                { mark: 14, gap: 6, rows: rows[index], end: width, line: x(now) },
              ).map((place) => ({ ...place, y: tops[index] + place.row * ROW + ROW / 2 })))
              const byKey = new Map(placed.map((place) => [place.key, place]))
              const days = Math.round((end - start) / DAY)
              const firstMonday = monday(start) < start ? monday(start) + 7 * DAY : monday(start)
              const every = days > 45 ? 14 : 7
              // Weeks can be told apart for a few months; a longer window is ruled by month or year.
              const ticks = days > 200
                ? timeTicks(start, end, Math.max(3, Math.min(12, Math.floor(width / 80))))
                : Array.from({ length: Math.floor((end - firstMonday) / (every * DAY)) + 1 }, (_, index) => firstMonday + index * every * DAY).map((time) => ({ time, label: formatDayMonth(time) }))
              const read = active ? shown.find((event) => event.key === active) : undefined
              // Eleven-pixel figures of one width: the name keeps its whole length inside the plot.
              const todayName = `Today, ${formatDayMonth(now)}`, half = todayName.length * 3.4 + 1
              const at = read ? byKey.get(read.key) : undefined
              return (
                <div className={styles.canvas}>
                  <svg width={width} height={height} className={styles.svg} aria-hidden="true">
                    <rect x={0} y={20} width={Math.max(0, x(now))} height={height - 20} className={styles.gone} />
                    {ticks.map(({ time: tick, label }) => (
                      <g key={tick}>
                        <line x1={x(tick)} x2={x(tick)} y1={20} y2={height} className={styles.week} />
                        {Math.abs(x(tick) - Math.max(half, Math.min(width - half, x(now)))) > half + 24 && x(tick) > 18 && x(tick) < width - 18 ? <text x={x(tick)} y={13} textAnchor="middle" className={styles.date}>{label}</text> : null}
                      </g>
                    ))}
                    {lanes.map((lane, index) => (index ? <line key={lane.key} x1={0} x2={width} y1={tops[index] - 7} y2={tops[index] - 7} className={styles.divide} /> : null))}
                    <line x1={x(now)} x2={x(now)} y1={18} y2={height} className={styles.today} />
                    <text x={Math.max(half, Math.min(width - half, x(now)))} y={13} textAnchor="middle" className={styles.todayName}>{todayName}</text>
                  </svg>
                  {shown.map((event) => {
                    const place = byKey.get(event.key)
                    if (!place) return null
                    const body = <><i aria-hidden="true" />{place.labelled ? <span aria-hidden="true">{event.title}</span> : null}</>
                    const shared = {
                      className: styles.event,
                      style: place.before ? { right: width - place.x - 7, top: place.y - ROW / 2 } : { left: place.x - 7, top: place.y - ROW / 2 },
                      'data-event': event.key,
                      'data-before': place.before ? 'true' : undefined,
                      'data-past': isPast(event, now) ? 'true' : undefined,
                      'data-major': event.major ? 'true' : undefined,
                      'data-crosses': !place.before && place.x < x(now) && place.x + widthOf(event) + 14 > x(now) ? 'true' : undefined,
                      'data-lit': event.key === active ? 'true' : undefined,
                      tabIndex: event.key === stopKey ? 0 : -1,
                      'aria-label': `${formatFullDay(event.date)}, ${laneName(event.lane)}: ${event.title}${event.facts?.length ? `. ${event.facts.map((fact) => `${fact.label} ${fact.value}`).join(', ')}` : ''}`,
                      onFocus: () => setActive(event.key),
                      onPointerEnter: () => setActive(event.key),
                    }
                    return event.href
                      ? <Link key={event.key} prefetch={false} href={event.href} {...shared}>{body}</Link>
                      : <button key={event.key} type="button" {...shared} onClick={() => setActive(event.key)}>{body}</button>
                  })}
                  {read && at ? (
                    <Reading
                      at={{ x: at.x, y: at.y }}
                      bounds={{ width, height: height + 60 }}
                      title={formatWeekdayDay(read.date)}
                      rows={[{ key: 'title', value: read.title }, ...(read.facts ?? []).map((fact) => ({ key: fact.label, label: fact.label, value: fact.value }))]}
                      note={read.source}
                    />
                  ) : null}
                </div>
              )
            }}
          </ChartContainer>
        </div>
      </div>

      <Agenda events={events} from={from} to={to} today={today} laneName={laneName} />
    </div>
  )
}

/** The narrow form. It has no window to choose: it covers all the days, and opens short. */
function Agenda({ events, from, to, today, laneName }: { events: readonly LaneEvent[]; from: string; to: string; today: string; laneName: (key: string) => string }) {
  const now = timeOf(today)
  const all = events.filter((event) => timeOf(event.date) >= timeOf(from) && timeOf(event.date) <= timeOf(to))
  const coming = all.filter((event) => !isPast(event, now)), past = all.filter((event) => isPast(event, now)).reverse()
  const later: Late[] = coming.map((event) => (event.date === coming[0].date || timeOf(event.date) <= now + AHEAD * DAY ? undefined : 'always'))
  const older: Late[] = past.map((_, index) => (index < BEHIND ? undefined : 'always'))
  const weeks = [...new Set(coming.map((event) => monday(timeOf(event.date))))]
  return (
    <div className={styles.narrow}>
      {coming.length === 0 ? <MissingValue variant="label" reason="None due" /> : (
        <ShowAll late={later}>
          {weeks.map((week) => {
            const inside = coming.flatMap((event, index) => (monday(timeOf(event.date)) === week ? [{ event, late: later[index] }] : []))
            return (
              <section key={week} className={styles.weekGroup} data-late={inside.every((item) => item.late) ? 'always' : undefined}>
                <h3>{formatDayRange(day(week), day(week + 6 * DAY))}</h3>
                <ul>{inside.map(({ event, late }) => <li key={event.key} data-late={late}><AgendaRow event={event} lane={laneName(event.lane)} when={formatWeekdayDay(event.date)} /></li>)}</ul>
              </section>
            )
          })}
        </ShowAll>
      )}
      {past.length ? (
        <section className={styles.weekGroup}>
          <h3>Past events</h3>
          <ShowAll late={older}>
            <ul>{past.map((event, index) => <li key={event.key} data-late={older[index]}><AgendaRow event={event} lane={laneName(event.lane)} when={formatFullDay(event.date)} past /></li>)}</ul>
          </ShowAll>
        </section>
      ) : null}
    </div>
  )
}

function AgendaRow({ event, lane, when, past = false }: { event: LaneEvent; lane: string; when: string | null; past?: boolean }): ReactNode {
  const body = (
    <>
      <span className={styles.when}><i data-past={past ? 'true' : undefined} data-major={event.major ? 'true' : undefined} aria-hidden="true" />{when}</span>
      <span className={styles.what}>
        <strong>{event.title}</strong>
        <small>{lane}{event.facts?.map((fact) => <span key={fact.label}> · {fact.label} {fact.value}</span>)}</small>
      </span>
    </>
  )
  return event.href ? <Link prefetch={false} href={event.href} className={styles.agendaRow}>{body}</Link> : <div className={styles.agendaRow}>{body}</div>
}
