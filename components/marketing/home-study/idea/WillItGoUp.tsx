import Link from 'next/link'
import { formatFullDay } from '@/lib/format-date'
import { US_SHARES } from '../us-shares'
import Drawn from './Drawn'
import styles from './WillItGoUp.module.css'

const DAY = 86_400_000
const time = (day: string) => Date.parse(`${day}T00:00:00Z`)
const [firstDay] = US_SHARES[0]
const [lastDay, lastValue] = US_SHARES[US_SHARES.length - 1]

/** The page runs on to 2033; the line stops where the figures do. */
const END = time('2033-07-01')
const TOP = 480
const across = (at: number) => ((at - time(firstDay)) / (END - time(firstDay))) * 100
const down = (value: number) => (1 - value / TOP) * 100

const stop = across(time(lastDay))
const line = US_SHARES.map(([day, value], index) => `${index ? 'L' : 'M'}${across(time(day)).toFixed(2)} ${down(value).toFixed(2)}`).join('')
const YEARS = [2016, 2018, 2020, 2022, 2024, 2026, 2028, 2030, 2032]

/** Almost eleven real years, a line that stops at its last day, and the answer in the space after it. */
export default function WillItGoUp() {
  return (
    <section className={styles.section} aria-labelledby="will-it-go-up">
      <h2 id="will-it-go-up" className={styles.question} data-field-obstacle>Will the market go up?</h2>

      <Drawn className={styles.drawing}>
        <div className={styles.plot}>
          <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" className={styles.past}>
            <path className={styles.area} d={`${line}V100H0Z`} />
            <path className={styles.track} d={line} />
          </svg>
          <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" className={`${styles.past} ${styles.ink}`}>
            <path d={line} />
          </svg>
          <span aria-hidden="true" className={styles.stop} style={{ left: `${stop}%`, top: `${down(lastValue)}%` }} />
          <p className={styles.start} style={{ top: `${down(US_SHARES[0][1])}%` }}>
            <span><b>$100</b> in US shares</span> {formatFullDay(firstDay)}
          </p>
          <p className={styles.end} style={{ left: `${stop}%`, top: `${down(lastValue)}%` }}>
            <b>${Math.round(lastValue)}</b> {formatFullDay(lastDay)}
          </p>
        </div>
        <ol className={styles.years} aria-hidden="true">
          {YEARS.map((year) => (
            <li key={year} data-ahead={year > 2026 || undefined} data-minor={year % 4 ? true : undefined} style={{ left: `${across(time(`${year}-01-01`) + DAY)}%` }}>{year}</li>
          ))}
        </ol>
      </Drawn>

      <div className={styles.words}>
        <p className={styles.answer} data-field-obstacle><span>Nobody</span> <span>knows.</span></p>
        <p className={styles.reading} data-field-obstacle>We show what has happened and where each number comes from.</p>
        <div className={styles.ways}>
          <Link prefetch={false} href="/markets/network" className={styles.first} data-field-obstacle>See what moves together</Link>
          <Link prefetch={false} href="/sign-up" className={styles.second} data-field-obstacle>Create a free account</Link>
        </div>
        <p className={styles.pledge} data-field-obstacle>
          No company pays to be ranked. <Link prefetch={false} href="/picks/weekly">See this week’s ranking</Link>
        </p>
      </div>

      <p className={styles.note} data-field-obstacle>
        Dividends included. <span>Source: Kenneth R. French Data Library.</span>
      </p>
    </section>
  )
}
