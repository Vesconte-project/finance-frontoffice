'use client'

import { ChevronLeft, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { formatWeekday, formatWeekdayDay } from '@/lib/format-date'
import { boxesOf, wordsIn } from './day-boxes'
import { pointing } from './pointing'
import { rove } from './roving'
import { COMPANIES, sectorLabel, totalOf, worth, type Day, type Report, type Sector } from './sample-week'
import { useGlide } from './use-glide'
import styles from './Drawings.module.css'

const GAP = 16
/** Under a day stands its date, over it its total. */
const FOOT = 50
const HEAD = 26
/** The column of dates beside the rows of a phone, and the total after a bar. */
const DATE = 44
const TOTAL = 54
const CARD = 284

const DayName = ({ date }: { date: string }) => <span className={styles.dayName}><span>{formatWeekday(date)}</span><strong>{Number(date.slice(8))}</strong></span>

/** Every company of a day, by name: what a phone's row and the small boxes of a desk open into. */
function OpenDay({ day, reports, place, onClose }: { day: Day; reports: readonly Report[]; place?: { left: number; width: number }; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const close = useRef(onClose)
  useEffect(() => { close.current = onClose })
  useEffect(() => {
    const node = ref.current
    node?.querySelector('button')?.focus({ preventScroll: true })
    const outside = (event: Event) => { if (node && !node.contains(event.target as Node)) close.current() }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [])
  return (
    <div ref={ref} className={styles.open} style={place} data-card={place ? '' : undefined} onKeyDown={(event) => { if (event.key === 'Escape') onClose() }}>
      <button type="button" className={styles.openHead} aria-label={`Close ${formatWeekdayDay(day.date)}`} onClick={onClose}>
        {place ? null : <ChevronLeft size={18} strokeWidth={1.8} aria-hidden="true" />}
        <DayName date={day.date} />
        <span className={styles.dayTotal}>{worth(reports.reduce((sum, report) => sum + report.size, 0))}</span>
        {place ? <X size={16} strokeWidth={1.8} aria-hidden="true" /> : null}
      </button>
      <ul>
        {reports.map((report) => <li key={report.name} data-tone={report.sector}><i aria-hidden="true" /><span>{report.name}</span><small>{sectorLabel(report.sector)}</small><b>{worth(report.size)}</b></li>)}
      </ul>
    </div>
  )
}

/** Five weekdays: how much of the market reports on each, and who. The fullest day of the week fills the height. */
export default function CalendarDrawing({ days, width, height, tall, rise, company, sector, pointed, onChoose, onPoint }: {
  days: readonly Day[]
  width: number
  height: number
  tall: boolean
  rise: boolean
  company: number
  sector: Sector | null
  pointed: string | null
  onChoose: (company: number) => void
  onPoint: (name: string | null) => void
}) {
  const [opened, setOpened] = useState<{ date: string; reports: readonly Report[] } | null>(null)
  const root = useRef<HTMLDivElement>(null)
  const most = Math.max(...days.map(totalOf))
  const shares = useGlide(days.map((day) => totalOf(day) / most), { rise })
  const open = opened && days.find((day) => day.date === opened.date)
  const close = () => {
    const from = opened?.date
    setOpened(null)
    window.requestAnimationFrame(() => root.current?.querySelector<HTMLElement>(`[data-opens='${from}']`)?.focus({ preventScroll: true }))
  }
  const label = 'Companies that report each day'

  if (tall) {
    const each = (height - 16) / days.length, room = width - DATE - TOTAL
    return (
      <div ref={root} className={styles.calendar} role="group" aria-label={label}>
        {open ? <OpenDay day={open} reports={open.reports} onClose={close} /> : days.map((day, index) => {
          if (day.closed) return <div key={index} className={styles.dayRow} style={{ height: each }}><DayName date={day.date} /><span className={styles.closed}>Closed<small>{day.closed}</small></span></div>
          const total = totalOf(day), two = day.reports.slice(0, 2).map((report) => report.name).join(', ')
          const shown = two.length * 6.7 + 30 > width - DATE ? 1 : 2, more = day.reports.length - shown
          return (
            <button key={index} type="button" className={styles.dayRow} style={{ height: each }} data-opens={day.date} aria-label={`${formatWeekdayDay(day.date)}: ${day.reports.length} companies, ${worth(total)}`} onClick={() => setOpened({ date: day.date, reports: day.reports })}>
              <DayName date={day.date} />
              <span className={styles.dayBody}>
                <span className={styles.dayBar}>
                  <span style={{ width: shares[index] * room }}>
                    {day.reports.map((report) => <i key={report.name} data-tone={report.sector} data-off={(sector !== null && sector !== report.sector) || undefined} style={{ flex: `${report.size} 1 0` }} />)}
                  </span>
                  <span className={styles.dayTotal}>{worth(total)}</span>
                </span>
                <span className={styles.dayWho}>{shown === 2 ? two : day.reports[0].name}{more > 0 ? <span>+{more}</span> : null}</span>
              </span>
            </button>
          )
        })}
      </div>
    )
  }

  const each = (width - GAP * (days.length - 1)) / days.length, room = height - FOOT - HEAD
  const first = days.findIndex((day) => day.reports.length)
  const at = open ? days.indexOf(open) * (each + GAP) : 0
  return (
    <div ref={root} className={styles.calendar} role="group" aria-label={label} onKeyDown={rove} onPointerLeave={() => onPoint(null)}>
      {days.map((day, index) => {
        const full = (totalOf(day) / most) * room, now = shares[index] * room, scale = full ? now / full : 0
        return (
          <div key={index} className={styles.day} data-growing={(full > 0 && scale < 0.92) || undefined} style={{ left: index * (each + GAP), width: each }}>
            {day.closed ? <span className={styles.closed}>Closed<small>{day.closed}</small></span> : <span className={styles.dayTotal} style={{ bottom: FOOT + now + 6 }}>{worth(totalOf(day))}</span>}
            {boxesOf(day.date, day.reports, each, full).map((box, place) => {
              const one = box.reports.length === 1 ? box.reports[0] : null
              const twin = one ? COMPANIES.findIndex((item) => item.ticker === one.ticker) : -1
              const words = wordsIn(box)
              return (
                <button
                  key={place} type="button" data-mark="" className={styles.block} data-tone={one?.sector}
                  data-rest={one ? undefined : ''} data-opens={one ? undefined : day.date}
                  data-chosen={(twin >= 0 && twin === company) || undefined}
                  data-lit={(one && pointed === one.name) || undefined}
                  data-off={(sector !== null && one && sector !== one.sector) || undefined}
                  tabIndex={index === first && place === 0 ? 0 : -1}
                  style={{ left: box.x, width: box.width - 2, bottom: FOOT + (full - box.y - box.height) * scale, height: Math.max(0, box.height * scale - 2) }}
                  aria-label={one ? `${one.name}, ${sectorLabel(one.sector)}, ${worth(one.size)}, ${formatWeekdayDay(day.date)}` : `${box.reports.length} more, ${formatWeekdayDay(day.date)}`}
                  onPointerMove={(event) => { if (pointing(event)) onPoint(one?.name ?? null) }}
                  onFocus={() => onPoint(one?.name ?? null)} onBlur={() => onPoint(null)}
                  onClick={() => { if (!one) { setOpened({ date: day.date, reports: box.reports }); return } onPoint(one.name); if (twin >= 0) onChoose(twin) }}
                >
                  {words.lines.map((line) => <span key={line} data-code={words.code || undefined}>{line}</span>)}
                  {one && words.value ? <strong>{worth(one.size)}</strong> : null}
                </button>
              )
            })}
            <DayName date={day.date} />
          </div>
        )
      })}
      {opened && open ? <OpenDay day={open} reports={opened.reports} place={{ left: Math.max(0, Math.min(width - CARD, at + each / 2 - CARD / 2)), width: CARD }} onClose={close} /> : null}
    </div>
  )
}
