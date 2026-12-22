'use client'

import { useState, type ReactNode } from 'react'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import SegmentedControl from '@/components/ui/SegmentedControl'
import { formatDayMonthRange, formatDayRange, formatFullDay, formatWeekdayDay } from '@/lib/format-date'
import { MISSING_REASON } from '@/lib/missing-value'
import AccountsDrawing from './AccountsDrawing'
import CalendarDrawing from './CalendarDrawing'
import RankingDrawing from './RankingDrawing'
import ReadingPanel, { type Reading } from './ReadingPanel'
import Strip, { type Column, type Stop } from './Strip'
import TiesDrawing, { TIE_REACH, around } from './TiesDrawing'
import { ENDS, LAST_YEAR, PART, REACH, YEARS, extremeOf, money, saidOf, shareOfSales, type Part } from './accounts'
import { COMPANIES, DAYS, MEASURES, RANKED_COMPANIES, RANKING, SECTORS, TEN, TIES, placeOf, placesBy, sectorLabel, totalOf, worth, type Measure, type Order, type Sector } from './sample-week'
import { useWidth } from './use-glide'
import styles from './ReadingTable.module.css'
import tones from './tones.module.css'

const VIEWS = ['Accounts', 'Relationships', 'Rankings', 'Calendar'] as const
type View = (typeof VIEWS)[number]

const TITLE: Record<View, string> = {
  Accounts: 'Where each dollar goes',
  Relationships: 'What moves together',
  Rankings: 'Long-term ranking',
  Calendar: 'Who reports when',
}
const OPEN: Record<View, { label: string; href: string }> = {
  Accounts: { label: 'Open Apple', href: '/stocks/AAPL/financials' },
  Relationships: { label: 'Open the atlas', href: '/markets/network' },
  Rankings: { label: 'Open the ranking', href: '/picks/long-term' },
  Calendar: { label: 'Open the calendar', href: '/calendar' },
}
const PLACES = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth', 'thirteenth', 'fourteenth', 'fifteenth', 'sixteenth', 'seventeenth', 'eighteenth', 'nineteenth', 'twentieth']
const SCORED = '2026-12-18'
const MOST_SALES = Math.max(...YEARS.map((year) => year.sales))
const MOST_REPORTED = Math.max(...DAYS.map(totalOf))
const WEEKS = [0, 1, 2, 3].map((week) => DAYS.slice(week * 5, week * 5 + 5))
/** The first twenty of the ranking, ten at a time. */
const TENS = [0, 1].map((ten) => ({ from: ten * TEN, to: ten * TEN + TEN, name: `${ten * TEN + 1} – ${ten * TEN + TEN}`, said: `Places ${ten * TEN + 1} to ${ten * TEN + TEN}` }))
const BEST = RANKING[0].score

type Sheet = {
  figure: string
  phrase: string
  /** Invented figures say so beside the figure. */
  sample: boolean
  drawing: ReactNode
  strip: { label: string; caption: ReactNode; columns: Column[]; stops: Stop[]; stop: number; onStop: (stop: number) => void; onPoint?: (stop: number | null) => void }
  panel: { title: string; meta: string; readings: Reading[]; foot?: ReactNode; source: ReactNode; chosen: string | null; pointed: string | null; verb?: string; onChoose: (key: string) => void; onPoint: (key: string | null) => void }
}

/**
 * One table, four readings. Every reading fills the same frame: what it says, the drawing, the
 * twenty columns it was taken from, its key readings and its source. Changing the reading keeps
 * the frame, the columns and the scales, and the company being read goes along.
 */
export default function ReadingTable() {
  const [view, setView] = useState<View>('Accounts')
  /** A drawing the reader asked for rises from zero; the first one is simply there. */
  const [asked, setAsked] = useState(false)
  const [year, setYear] = useState(LAST_YEAR)
  const [yearAt, setYearAt] = useState<number | null>(null)
  const [part, setPart] = useState<Part>('netIncome')
  const [partAt, setPartAt] = useState<Part | null>(null)
  const [company, setCompany] = useState(RANKING[0].company)
  const [companyAt, setCompanyAt] = useState<number | null>(null)
  const [order, setOrder] = useState<Order>('score')
  const [measureAt, setMeasureAt] = useState<Measure | null>(null)
  const [week, setWeek] = useState(0)
  const [sector, setSector] = useState<Sector | null>(null)
  const [sectorAt, setSectorAt] = useState<Sector | null>(null)
  const [reportAt, setReportAt] = useState<string | null>(null)
  const [width, ref] = useWidth(953)
  const tall = width < 560
  const height = tall ? 480 : 372
  const size = { width, height, tall, rise: asked }

  const change = (next: View) => {
    setView(next)
    setAsked(true)
    setYearAt(null); setPartAt(null); setCompanyAt(null); setMeasureAt(null); setSectorAt(null); setReportAt(null)
  }

  const accounts = (): Sheet => {
    const read = YEARS[yearAt ?? year], shown = PART[part], latest = YEARS[LAST_YEAR]
    return {
      figure: money(read[part]),
      phrase: saidOf(read, part), sample: false,
      drawing: <AccountsDrawing key="accounts" {...size} year={read} chosen={part} pointed={partAt} onChoose={setPart} onPoint={setPartAt} />,
      strip: {
        label: 'Fiscal year',
        caption: <><span data-tone="rest"><i aria-hidden="true" />Sales</span>{part === 'sales' ? null : <span data-tone={shown.role}><i aria-hidden="true" />{shown.label}</span>}{read === latest ? null : <span><i data-dash="" aria-hidden="true" />{latest.fiscalYear}</span>}</>,
        columns: YEARS.map((item) => ({
          label: String(item.fiscalYear),
          pieces: part === 'sales' ? [{ value: item.sales / MOST_SALES, tone: 'sales' }] : [{ value: item[part] / MOST_SALES, tone: shown.role }, { value: (item.sales - item[part]) / MOST_SALES, tone: 'rest' }],
        })),
        stops: YEARS.map((item, index) => ({ from: index, to: index + 1, name: String(item.fiscalYear), said: `Fiscal ${item.fiscalYear}: ${shown.label} ${money(item[part])}, sales ${money(item.sales)}` })),
        stop: yearAt ?? year,
        onStop: (next) => { setYear(next); setYearAt(null) },
        onPoint: setYearAt,
      },
      panel: {
        title: 'Of each $100', meta: `Fiscal ${read.fiscalYear}`,
        readings: ENDS.map((end) => ({ key: end, label: PART[end].label, value: `$${(shareOfSales(read, end) * 100).toFixed(2)}`, note: extremeOf(read, end), at: REACH[end].place(shareOfSales(read, end)), before: read === latest ? undefined : REACH[end].place(shareOfSales(latest, end)), band: REACH[end].usual, tone: PART[end].role })),
        foot: <><span><i aria-hidden="true" />Usual range, 20 years{read === latest ? null : <><i data-ring="" aria-hidden="true" />{latest.fiscalYear}</>}</span><span>Net income {read.otherIncome < 0 ? 'is after' : 'includes'} ${(Math.abs(read.otherIncome / read.sales) * 100).toFixed(2)} of other {read.otherIncome < 0 ? 'expense' : 'income'}</span></>,
        source: <><span>Apple, Form {read.form}, filed {formatFullDay(read.filed)}</span><span>{read.accession}</span></>,
        chosen: part, pointed: partAt, onChoose: (key) => setPart(key as Part), onPoint: (key) => setPartAt(key as Part | null),
      },
    }
  }

  const relationships = (): Sheet => {
    const closest = TIES[company][0], subject = COMPANIES[company]
    const tie = new Map(TIES[company].map((item) => [item.company, item.value]))
    return {
      figure: closest.value.toFixed(2),
      phrase: `between ${subject.name} and ${COMPANIES[closest.company].name}, ${TIES[closest.company][0].company === company ? 'each other’s closest' : 'its closest'}`, sample: true,
      drawing: <TiesDrawing key="ties" {...size} company={company} pointed={companyAt} onChoose={(next) => { setCompany(next); setCompanyAt(null) }} onPoint={setCompanyAt} />,
      strip: {
        label: 'Company',
        caption: <span>Its five closest, among twenty companies</span>,
        columns: COMPANIES.map((item, index) => ({ label: item.ticker, pieces: [index === company ? { value: 1, tone: 'own' } : tie.has(index) ? { value: tie.get(index)! / TIE_REACH, tone: item.sector } : { value: 0.04, tone: 'none' }] })),
        stops: COMPANIES.map((item, index) => ({ from: index, to: index + 1, name: item.name, said: `${item.name}, ${sectorLabel(item.sector)}` })),
        stop: company,
        onStop: setCompany,
      },
      panel: {
        title: subject.name, meta: subject.ticker,
        readings: around(company).slice().sort((a, b) => b.value - a.value).map((item) => {
          const other = COMPANIES[item.company]
          return { key: String(item.company), label: other.name, note: sectorLabel(other.sector), value: item.value.toFixed(2), at: item.value, band: [0, item.value] as const, tone: other.sector, swatch: true }
        }),
        foot: 'From 0, unrelated, to 1, in step',
        source: <span>Daily returns, year to {formatFullDay(SCORED)}</span>,
        chosen: null, pointed: companyAt === null ? null : String(companyAt), verb: 'Centre on',
        onChoose: (key) => { setCompany(Number(key)); setCompanyAt(null) }, onPoint: (key) => setCompanyAt(key === null ? null : Number(key)),
      },
    }
  }

  const rankings = (): Sheet => {
    const ten = Math.floor(placeOf(company) / TEN), rows = RANKING.slice(ten * TEN, ten * TEN + TEN)
    const place = placeOf(companyAt ?? company), row = RANKING[place], subject = COMPANIES[row.company]
    const placed = (by: Order) => (by === 'score' ? PLACES[place] : PLACES[placesBy(rows, by)[place - ten * TEN]])
    const value = order === 'score' ? row.score : row.parts[order]
    const reading = (by: Measure): Reading => ({
      key: String(by), label: MEASURES[by].label, value: String(row.parts[by]), missing: row.parts[by] === null ? MISSING_REASON.notScored : undefined,
      note: row.parts[by] === null ? undefined : `${placed(by)} of ten`, at: (row.parts[by] ?? 0) / 100, marks: rows.flatMap((item) => item.parts[by] ?? []).map((part) => part / 100), tone: `rank-${by + 1}`,
    })
    return {
      figure: value === null ? MISSING_REASON.notScored : String(value),
      phrase: order === 'score' ? `${subject.name}, ${placed('score')} of ${RANKED_COMPANIES}` : `${subject.name}, ${value === null ? '' : `${placed(order)} of these ten `}on ${MEASURES[order].label.toLowerCase()}`, sample: true,
      drawing: <RankingDrawing key="ranking" rows={rows} from={ten * TEN} tall={tall} rise={asked} order={order} company={company} pointed={companyAt} measure={measureAt} onOrder={setOrder} onChoose={setCompany} onPoint={setCompanyAt} />,
      strip: {
        label: 'Places',
        caption: tall ? <>{MEASURES.map((measure, index) => <span key={measure.key} data-tone={`part-${index + 1}`}><i aria-hidden="true" />{measure.label}</span>)}</> : <span>First twenty scores</span>,
        columns: RANKING.map((item, index) => {
          const parts = item.parts.map((part, by) => (part ?? 0) * MEASURES[by].weight), whole = parts.reduce((sum, part) => sum + part, 0)
          return { label: String(index + 1), pieces: parts.map((part, by) => ({ value: (part / whole) * (item.score / BEST), tone: `part-${by + 1}`, pale: order !== 'score' && order !== by })) }
        }),
        stops: TENS,
        stop: ten,
        onStop: (next) => { if (next !== ten) setCompany(RANKING[next * TEN].company) },
      },
      panel: {
        title: subject.name, meta: subject.ticker,
        readings: [{ key: 'score', label: 'Score', value: String(row.score), note: `${placed('score')} of ${RANKED_COMPANIES}`, at: row.score / 100, marks: rows.map((item) => item.score / 100), tone: 'score' }, reading(0), reading(1), reading(2)],
        foot: 'Each line is one of these ten',
        source: <span>Scores of {formatFullDay(SCORED)}</span>,
        chosen: String(order), pointed: measureAt === null ? null : String(measureAt), verb: 'Order by',
        onChoose: (key) => setOrder(key === 'score' ? 'score' : (Number(key) as Measure)), onPoint: (key) => setMeasureAt(key === null || key === 'score' ? null : (Number(key) as Measure)),
      },
    }
  }

  const calendar = (): Sheet => {
    const days = WEEKS[week], reports = days.flatMap((day) => day.reports)
    const total = reports.reduce((sum, report) => sum + report.size, 0)
    const bySector = SECTORS.map((item) => ({ ...item, size: reports.filter((report) => report.sector === item.key).reduce((sum, report) => sum + report.size, 0), count: reports.filter((report) => report.sector === item.key).length }))
    const most = Math.max(...bySector.map((item) => item.size))
    const read = days.flatMap((day) => day.reports.map((report) => ({ day, report }))).find((item) => item.report.name === reportAt)
    return {
      figure: read ? worth(read.report.size) : String(reports.length),
      phrase: read ? `${read.report.name} reports ${formatWeekdayDay(read.day.date)}` : `companies report, ${formatDayRange(days[0].date, days[4].date)}`, sample: true,
      drawing: <CalendarDrawing key="calendar" {...size} days={days} company={company} sector={sectorAt ?? sector} pointed={reportAt} onChoose={setCompany} onPoint={setReportAt} />,
      strip: {
        label: 'Week',
        caption: <span>Market value reporting each day, four weeks</span>,
        columns: DAYS.map((day) => ({
          label: String(Number(day.date.slice(8))),
          pieces: SECTORS.map((item) => ({ value: day.reports.filter((report) => report.sector === item.key).reduce((sum, report) => sum + report.size, 0) / MOST_REPORTED, tone: item.key })),
        })),
        stops: WEEKS.map((item, index) => ({ from: index * 5, to: index * 5 + 5, name: formatDayMonthRange(item[0].date, item[4].date) ?? '', said: `${formatDayRange(item[0].date, item[4].date)}, ${item.flatMap((day) => day.reports).length} companies` })),
        stop: week,
        onStop: setWeek,
      },
      panel: {
        title: 'By sector', meta: worth(total),
        readings: bySector.map((item) => ({ key: item.key, label: item.label, value: item.size ? worth(item.size) : 'None', note: item.count ? String(item.count) : undefined, at: (item.size / most) * 0.98, band: [0, (item.size / most) * 0.98] as const, tone: item.key, swatch: true })),
        source: <span>Market value on {formatFullDay(SCORED)}</span>,
        chosen: sector, pointed: sectorAt ?? read?.report.sector ?? null, verb: 'Show',
        onChoose: (key) => setSector(sector === key ? null : (key as Sector)), onPoint: (key) => setSectorAt(key as Sector | null),
      },
    }
  }

  const sheet = view === 'Accounts' ? accounts() : view === 'Relationships' ? relationships() : view === 'Rankings' ? rankings() : calendar()
  const open = OPEN[view]

  return (
    <section className={`${styles.reading} ${tones.tones}`} aria-labelledby="table-title" data-view={view}>
      <h2 id="table-title" className="sr-only">Readings</h2>
      <div className={styles.bar}>
        <SegmentedControl options={VIEWS} value={view} onChange={change} ariaLabel="Reading" className={styles.switch} analyticsId="home_reading" />
        <Link prefetch={false} href={open.href} className={styles.open}>{open.label}<ArrowRight size={16} strokeWidth={2} aria-hidden="true" /></Link>
      </div>
      <header className={styles.head}>
        <h3 data-field-obstacle="">{TITLE[view]}</h3>
        <p data-field-obstacle=""><strong>{sheet.figure}</strong><span><span className={styles.said}>{sheet.phrase}</span>{sheet.sample ? <em className={styles.sample}>Sample</em> : null}</span></p>
      </header>
      {/* The network behind the page opens a company on a click near one of its dots, except inside
          an element it takes for foreground. This attribute marks a whole solid panel as that. */}
      <div className={styles.table} contentEditable={false}>
        <div className={styles.main}>
          <div ref={ref} className={styles.drawing}>{sheet.drawing}</div>
          <Strip {...sheet.strip} />
        </div>
        <ReadingPanel {...sheet.panel} />
      </div>
      <Link prefetch={false} href={open.href} className={`${styles.open} ${styles.after}`}>{open.label}<ArrowRight size={16} strokeWidth={2} aria-hidden="true" /></Link>
    </section>
  )
}
