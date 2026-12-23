'use client'

import { OPEN_TO, OPEN_YEAR, YEARS, currencyOf, dollarWords, fullDay, yearName, yearWords } from './money-data'
import CurrencyWord from './CurrencyWord'
import { useMoney } from './MoneyChoice'
import MoneySearch from './MoneySearch'
import WordChoice from './WordChoice'
import YearDrawing from './YearDrawing'
import plot from './Plot.module.css'
import styles from './FirstScreen.module.css'

const YEAR_OPTIONS = [...YEARS].reverse().map((year) => ({ value: year, label: yearName(year), word: String(year) }))

/** The finding, written by the figures; its year and its currency are the controls. */
export default function FirstScreen() {
  const { currency, year, reading, choose, touched } = useMoney()
  const words = yearWords(reading), { plural } = currencyOf(currency), dollar = dollarWords(reading.dollar, currency)
  const open = year === OPEN_YEAR
  return (
    <div className={styles.first}>
      <div className={styles.lead}>
        <h1 className={styles.title} data-open={open ? '' : undefined}>
          <span className={plot.clear} data-field-obstacle="">
            <span>US shares {words.verb}</span>{' '}
            <span>
              {words.usd} in <WordChoice name="Year" value={year} options={YEAR_OPTIONS} onChange={(next) => choose({ year: next })} after={open ? ',' : '.'} />
              {open ? ` ${OPEN_TO}.` : ''}
            </span>
          </span>{' '}
          <span className={plot.clear} data-field-obstacle="">In <CurrencyWord after="," /> <em>{words.turn}{words.own}</em>.</span>
        </h1>
        <p className={styles.dollar}><span className={plot.clear} data-field-obstacle="">{dollar}</span></p>
      </div>
      <div className={styles.house}>
        <p className={plot.clear} data-field-obstacle="">Vesconte publishes research on listed companies: what they earn, what they pay out and what moves with them.</p>
        <MoneySearch />
      </div>
      <div className={styles.drawing}><YearDrawing /></div>
      <p className={styles.source}>
        <span className={plot.clear} data-field-obstacle="">
          {fullDay(reading.from)} to {fullDay(reading.to)}, before tax and costs. Shares of US companies listed in the US, dividends included: Kenneth R. French Data Library. Exchange rates: European Central Bank.
        </span>
      </p>
      <p className="sr-only" role="status">
        {touched ? `US shares ${words.verb} ${words.usd} in ${year}${open ? `, ${OPEN_TO}` : ''}. In ${plural}, ${words.turn}${words.own}. ${dollar}` : ''}
      </p>
    </div>
  )
}
