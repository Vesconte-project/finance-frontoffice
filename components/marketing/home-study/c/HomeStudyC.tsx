import type { CSSProperties } from 'react'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import HeaderSearch from '@/components/HeaderSearch'
import TapToActivateField from '@/components/search/TapToActivateField'
import MissingValue from '@/components/ui/MissingValue'
import { formatDayMonth, formatFullDay } from '@/lib/format-date'
import { MISSING_REASON } from '@/lib/missing-value'
import Plate, { type PlateColumn } from './Plate'
import ReadingTable from './ReadingTable'
import { LAST_YEAR, PART, YEARS, money, type Part } from './accounts'
import { COMPANIES, DAYS, MEASURES, RANKING, SECTORS, STANDING, WEEKLY, companyAt, placeOf, totalOf, worth } from './sample-week'
import styles from './HomeStudyC.module.css'
import tones from './tones.module.css'

type Entry = { when: string; title: string; said: string; href: string; sample: boolean; columns: readonly PlateColumn[]; mark: { from: number; to: number; said: string }; first: string; last: string }

const latest = YEARS[LAST_YEAR]
const SCORED = '2026-12-18'

/* Who reports: twenty weekdays, and the fullest of them. */
const fullest = DAYS.reduce((most, day) => (totalOf(day) > totalOf(most) ? day : most))
const reports: PlateColumn[] = DAYS.map((day) => ({
  label: formatDayMonth(day.date) ?? '', said: day.closed ? 'Closed' : worth(totalOf(day)),
  pieces: SECTORS.map((sector) => ({ tone: sector.key, value: day.reports.filter((report) => report.sector === sector.key).reduce((sum, report) => sum + report.size, 0) })),
}))

/* This week's ten, from the first. */
const TENTHS = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth', 'Ninth', 'Tenth']
const weekly: PlateColumn[] = WEEKLY.scores.map((score, place) => ({ label: TENTHS[place], said: String(score), pieces: [{ value: score, tone: 'plain' }] }))

/* Every long-term score, lowest to highest, and where the first twenty-five begin. */
const steps = STANDING.counts.length
const scoreAt = (step: number) => STANDING.from + step * STANDING.step
const standing: PlateColumn[] = STANDING.counts.map((count, step) => ({ label: `${scoreAt(step)} – ${scoreAt(step + 1) - 1}`, said: `${count} companies`, pieces: [{ value: count, tone: step >= steps - STANDING.top ? 'sales' : 'rest' }] }))

/* How much Apple's sales grew each year, as filed, and the last year that grew faster. */
const growth = YEARS.slice(1).map((year, index) => ({ year: year.fiscalYear, value: (year.sales / YEARS[index].sales - 1) * 100 }))
const grew = growth[growth.length - 1]
const faster = growth.slice(0, -1).findLast((item) => item.value > grew.value)
const signed = (value: number) => `${value < 0 ? '−' : '+'}${Math.abs(value).toFixed(1)}%`

/** What is on the site, newest first. Everything but the filing is a sample. */
const LATEST: readonly Entry[] = [
  {
    when: `From ${formatDayMonth(DAYS[0].date)}`, title: 'Company reports', said: `Busiest day, ${formatDayMonth(fullest.date)}`, href: '/calendar', sample: true,
    columns: reports, mark: { from: DAYS.indexOf(fullest), to: DAYS.indexOf(fullest) + 1, said: worth(totalOf(fullest)) }, first: reports[0].label, last: reports[reports.length - 1].label,
  },
  {
    when: formatDayMonth('2026-12-21') ?? '', title: 'Weekly ranking', said: `${WEEKLY.sector}, ${WEEKLY.lens}`, href: '/picks/weekly', sample: true,
    columns: weekly, mark: { from: 0, to: 1, said: weekly[0].said }, first: TENTHS[0], last: TENTHS[9],
  },
  {
    when: formatDayMonth(SCORED) ?? '', title: 'Long-term ranking', said: `The top 25 start at ${scoreAt(steps - STANDING.top)}`, href: '/picks/long-term', sample: true,
    columns: standing, mark: { from: steps - STANDING.top, to: steps, said: 'Top 25' }, first: `Score ${STANDING.from}`, last: String(scoreAt(steps) - 1),
  },
  {
    when: formatDayMonth(latest.filed) ?? '', title: `Apple’s fiscal ${latest.fiscalYear}`, said: faster ? `Fastest sales growth since ${faster.year}` : 'Fastest sales growth on file', href: '/stocks/AAPL/financials', sample: false,
    columns: growth.map((item) => ({ label: String(item.year), said: signed(item.value), pieces: [{ value: item.value, tone: item.value < 0 ? 'cost' : 'profit' }] })),
    mark: { from: growth.length - 1, to: growth.length, said: signed(grew.value) }, first: String(growth[0].year), last: String(grew.year),
  },
]

const FILED: readonly Part[] = ['sales', 'costOfSales', 'netIncome']
/** A company of the ranking with a measure that was not scored. */
const missing = RANKING[placeOf(companyAt('QAC'))]

/** Three rows of a claim's evidence: a measure, its bar and its figure. */
function Measures({ values }: { values: readonly (number | null)[] | null }) {
  return (
    <ul className={styles.rows}>
      {MEASURES.map((measure, index) => {
        const value = values ? values[index] : measure.weight
        return (
          <li key={measure.key} data-tone={`rank-${index + 1}`}>
            <span>{measure.label}</span>
            <span className={styles.track} aria-hidden="true"><i style={{ '--share': `${value ?? 0}%` } as CSSProperties} /></span>
            {value === null ? <MissingValue reason={MISSING_REASON.notScored} variant="label" /> : <b>{value}{values ? '' : '%'}</b>}
          </li>
        )
      })}
    </ul>
  )
}

/**
 * The reading table: one frame that four readings fill in turn, then what is on the site this
 * week, how we work, and the search. The left edge of every title is the logo's.
 * `contentEditable={false}` on the solid panels keeps the network behind them from answering
 * their clicks (see ReadingTable).
 */
export default function HomeStudyC() {
  return (
    <div className={tones.tones}>
      <ReadingTable />
      <section className={styles.section} aria-labelledby="latest-title">
        <h2 id="latest-title" data-field-obstacle="">Latest</h2>
        <ul className={styles.sheet} contentEditable={false} data-four="">
          {LATEST.map((entry) => (
            <li key={entry.href}>
              <Link prefetch={false} href={entry.href} className={styles.entry}>
                <span className={styles.when}>{entry.when}{entry.sample ? <em>Sample</em> : null}</span>
                <Plate columns={entry.columns} mark={entry.mark} first={entry.first} last={entry.last} />
                <span className={styles.what}><strong>{entry.title}</strong><span>{entry.said}</span></span>
                <ArrowRight size={18} strokeWidth={1.8} aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <section className={styles.section} aria-labelledby="work-title">
        <div className={styles.line}>
          <h2 id="work-title" data-field-obstacle="">How we work</h2>
          <p><Link prefetch={false} href="/product#methodology">Method</Link><Link prefetch={false} href="/product#limits">Limits</Link></p>
        </div>
        <ul className={styles.sheet} contentEditable={false} data-three="">
          <li className={styles.claim}>
            <strong>Accounts are read from the filing.</strong>
            <ul className={styles.rows}>
              {FILED.map((part) => <li key={part}><span>{PART[part].label}</span><span className={styles.filed}>{latest[part].toLocaleString('en-US')}<ArrowRight size={14} strokeWidth={1.8} aria-hidden="true" /></span><b>{money(latest[part])}</b></li>)}
            </ul>
            <p className={styles.source}><Link prefetch={false} href="/stocks/AAPL/financials">Apple, Form {latest.form}, filed {formatFullDay(latest.filed)}</Link><span>{latest.accession}, $ millions</span></p>
          </li>
          <li className={styles.claim}>
            <strong>A model ranks. No one reorders.</strong>
            <Measures values={null} />
            <p className={styles.source}><span>Long-term ranking</span><span>Weight of each measure</span></p>
          </li>
          <li className={styles.claim}>
            <strong>A missing figure stays missing.</strong>
            <Measures values={missing.parts} />
            <p className={styles.source}><span>{COMPANIES[missing.company].name}<em>Sample</em></span><span>Long-term scores of {formatFullDay(SCORED)}</span></p>
          </li>
        </ul>
      </section>
      <section className={`${styles.section} ${styles.last}`} aria-labelledby="open-title">
        <h2 id="open-title" data-field-obstacle="">Open a company</h2>
        <div className={styles.search} contentEditable={false}>
          <TapToActivateField>
            <HeaderSearch className="w-full" maxSuggestions={4} placeholder="Search a ticker or company…" />
          </TapToActivateField>
        </div>
      </section>
    </div>
  )
}
