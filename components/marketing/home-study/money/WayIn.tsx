'use client'

import Link from 'next/link'
import { withDisplayCurrency } from '@/lib/display-currency'
import CurrencyWord from './CurrencyWord'
import { COMPANY, companyWords } from './money-data'
import { useMoney } from './MoneyChoice'
import MoneySearch from './MoneySearch'
import plot from './Plot.module.css'
import styles from './WayIn.module.css'

/** From all US shares to one company, in the sentence the page began with, and from there to the visitor's own. */
export default function WayIn() {
  const { currency, year } = useMoney()
  const { did, turn, own } = companyWords({ currency, year })
  return (
    <section className={styles.way} aria-labelledby="money-way">
      <h2 id="money-way" className={styles.title} data-long={turn ? '' : undefined}>
        <span className={plot.clear} data-field-obstacle="">{COMPANY.name} shares {did}.</span>{' '}
        <span className={plot.clear} data-field-obstacle="">In <CurrencyWord after="," /> <em>{turn}{own}</em>.</span>{' '}
        <span className={plot.clear} data-field-obstacle="">What did yours make?</span>
      </h2>
      <div className={styles.search}>
        <p><span className={plot.clear} data-field-obstacle="">Look up a company you own.</span></p>
        <MoneySearch last />
      </div>
      <div className={styles.foot} data-field-obstacle="">
        <Link href={withDisplayCurrency(`/stocks/${COMPANY.symbol}`, currency)} prefetch={false} className={styles.open}>
          Open {COMPANY.name}
          <svg viewBox="0 0 12 12" aria-hidden="true"><path d="M1.5 6h9M6.75 2l3.75 4-3.75 4" /></svg>
        </Link>
        <p>Dividends included, before tax and costs, from whole-dollar figures in {COMPANY.name}’s 2020 and 2025 annual reports. Exchange rates: European Central Bank.</p>
      </div>
    </section>
  )
}
