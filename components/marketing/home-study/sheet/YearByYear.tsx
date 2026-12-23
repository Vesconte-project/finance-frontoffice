import type { ReactNode } from 'react'
import { APPLE_OWNERS, APPLE_YEARS } from '../apple-accounts'
import { APPLE_DIVIDENDS_PER_SHARE } from './dividends-per-share'
import { billions } from './money-flow'
import { Amounts, OneAmount, SalesAndProfit } from './YearCharts'
import styles from './YearByYear.module.css'

const LATEST = APPLE_YEARS[APPLE_YEARS.length - 1]!
const BEFORE = APPLE_YEARS[APPLE_YEARS.length - 2]!
const OWNERS = APPLE_OWNERS[APPLE_OWNERS.length - 1]!
const PAID = APPLE_DIVIDENDS_PER_SHARE
const PAID_NOW = PAID[PAID.length - 1]!

const change = (now: number, before: number) => `${now >= before ? '+' : '−'}${Math.abs(Math.round((now / before - 1) * 100))}%`
const dollars = (value: number) => `$${value.toFixed(2)}`

function Question({ title, answer, context, children }: { title: string; answer: string; context: string; children: ReactNode }) {
  return (
    <article className={styles.question}>
      <h3>{title}</h3>
      <p><strong>{answer}</strong> <span>{context}</span></p>
      {children}
    </article>
  )
}

/** The same company over the years: one large question, two beside it. */
export default function YearByYear() {
  return (
    <div className={styles.board}>
      <Question title="Is it growing?" answer={change(LATEST.sales, BEFORE.sales)} context={`in sales and ${change(LATEST.netIncome, BEFORE.netIncome)} in profit, fiscal ${LATEST.fiscalYear}`}>
        <SalesAndProfit
          ariaLabel={`Apple’s sales and net profit each fiscal year from ${APPLE_YEARS[0]!.fiscalYear} to ${LATEST.fiscalYear}. Sales went from ${billions(APPLE_YEARS[0]!.sales)} to ${billions(LATEST.sales)} and net profit from ${billions(APPLE_YEARS[0]!.netIncome)} to ${billions(LATEST.netIncome)}.`}
          years={APPLE_YEARS.map((year) => year.fiscalYear)}
          sales={APPLE_YEARS.map((year) => year.sales)}
          profit={APPLE_YEARS.map((year) => year.netIncome)}
          text={billions}
        />
      </Question>
      <Question title="What does it pay per share?" answer={dollars(PAID_NOW.paid)} context={`in dividends, up every year since ${PAID[0]!.fiscalYear}`}>
        <OneAmount
          ariaLabel={`Apple’s dividends per share each fiscal year, from ${dollars(PAID[0]!.paid)} in ${PAID[0]!.fiscalYear} to ${dollars(PAID_NOW.paid)} in ${PAID_NOW.fiscalYear}.`}
          years={PAID.map((year) => year.fiscalYear)}
          values={PAID.map((year) => year.paid)}
          name="Dividend"
          text={dollars}
        />
      </Question>
      <Question title="How much does it owe?" answer={billions(OWNERS.debt)} context={`of debt, with ${billions(OWNERS.cash)} in cash and securities`}>
        <Amounts
          ariaLabel={`Apple’s cash and securities, and its debt, at the end of each fiscal year from ${APPLE_OWNERS[0]!.fiscalYear} to ${OWNERS.fiscalYear}. In ${OWNERS.fiscalYear} it held ${billions(OWNERS.cash)} and owed ${billions(OWNERS.debt)}.`}
          years={APPLE_OWNERS.map((year) => year.fiscalYear)}
          lines={[
            { name: 'Cash', tone: 'var(--up)', values: APPLE_OWNERS.map((year) => year.cash) },
            { name: 'Debt', tone: 'color-mix(in srgb, var(--down) 90%, var(--bg))', values: APPLE_OWNERS.map((year) => year.debt) },
          ]}
          text={billions}
        />
      </Question>
    </div>
  )
}
