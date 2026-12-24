'use client'

import { useMemo, useRef } from 'react'
import { useCompanyFigures } from '@/components/companies/useCompanyFigures'
import { useWait } from '@/components/companies/useWait'
import RetryButton from '@/components/ui/RetryButton'
import StatePrompt from '@/components/ui/StatePrompt'
import { catalogueOf } from '@/lib/companies/catalogue'
import { figureOf, periodOf } from '@/lib/companies/company'
import { FIGURE_KEYS, type CompanyFigures as Answer } from '@/lib/companies/contract'
import { FIGURE_WORDS } from '@/lib/companies/figures'
import { stateCopy } from '@/lib/state-copy'
import FigureCloud from './FigureCloud'
import { useClouds } from './useClouds'
import styles from './CompanyFigures.module.css'

const STATUS = { loading: () => 'Loading figures', ready: () => null, failed: (ticker: string) => stateCopy('company.figures.failed', { ticker }).title }

/**
 * The figures of one company, A to Z, under its price chart. Each is one drawing: a dot for every company that has
 * the figure, a ring on this one and, on a stem from the ring, its value. No total, no order of ours, no word on
 * which side is better.
 *
 * The browser asks for them once the page is there, in the read `/companies` shares. What the reader points at stays
 * in the browser: nothing in here is measured (`data-analytics-ignore`) or recorded (`ph-no-capture`).
 */
export default function CompanyFigures({ ticker, name }: { ticker: string; name: string }) {
  const { read, retry } = useCompanyFigures()
  const titleRef = useRef<HTMLHeadingElement>(null)
  // The button that was pressed leaves with the message: the reader stays at the block.
  const askAgain = () => {
    titleRef.current?.focus({ preventScroll: true })
    retry()
  }
  return (
    <section
      className={`${styles.block} ph-no-capture`}
      aria-labelledby="figures-title"
      aria-busy={read.status === 'loading'}
      data-analytics-ignore=""
      data-company-figures={read.status}
    >
      <header className={styles.head}>
        <h2 id="figures-title" ref={titleRef} tabIndex={-1}>Figures</h2>
        {read.status === 'failed' ? null : <Key name={name} />}
      </header>
      <p className="sr-only" role="status">{STATUS[read.status](ticker)}</p>
      {read.status === 'failed'
        ? <Failed ticker={ticker} againAt={read.againAt} onRetry={askAgain} />
        : <List ticker={ticker} answer={read.status === 'ready' ? read.answer : null} />}
    </section>
  )
}

function Key({ name }: { name: string }) {
  return (
    <>
      <p className={styles.key}>One dot per company</p>
      <p className={styles.key}>
        <span data-name=""><i data-ring="" />{name}</span>
        <span><i data-dot="lower" />Lower</span>
        <span><i data-dot="" />Same or higher</span>
      </p>
    </>
  )
}

/** Without an answer yet, every figure in its place with an empty scale. */
function List({ ticker, answer }: { ticker: string; answer: Answer | null }) {
  const catalogue = useMemo(() => answer && catalogueOf(answer), [answer])
  const company = useMemo(() => catalogue?.find(ticker) ?? null, [catalogue, ticker])
  const { plotRef, drawn } = useClouds(catalogue, company)
  return (
    <ul className={styles.list}>
      {(catalogue?.keys ?? FIGURE_KEYS).map((key, index) => {
        const said = catalogue && figureOf(catalogue, company, key)
        return (
          <li key={key} className={styles.figure} data-figure={key} data-missing={said?.value === null ? '' : undefined}>
            <h3 className={styles.name}>{FIGURE_WORDS[key].name}</h3>
            <p className={styles.about}>{FIGURE_WORDS[key].calculation}</p>
            {/* All the plots have one size: the first is measured for the others. */}
            <FigureCloud figure={key} said={said} catalogue={catalogue} company={company} drawn={drawn} plotRef={index === 0 ? plotRef : undefined} />
            <div className={styles.says}>
              <p className={styles.stand}>
                {said ? said.value === null ? said.says[0] : <Together parts={said.says} /> : <i className={styles.wait} aria-hidden="true" />}
              </p>
              <p className={styles.source}><Together parts={said?.from ?? [periodOf(key)]} /></p>
            </div>
          </li>
        )
      })}
    </ul>
  )
}

/** Things said together share a line or take one each. */
const Together = ({ parts }: { parts: readonly string[] }) => <span>{parts.map((part) => <span key={part}>{part}</span>)}</span>

function Failed({ ticker, againAt, onRetry }: { ticker: string; againAt: number | null; onRetry: () => void }) {
  const wait = useWait(againAt)
  return (
    <div className={styles.failed}>
      <StatePrompt
        id={wait ? 'company.figures.failed.wait' : 'company.figures.failed'}
        params={wait ? { ticker, wait } : { ticker }}
        actions={(copy) => (
          <RetryButton feedback={false} variant="primary" size="sm" analyticsId="ticker_figures_retry" disabled={wait !== null} onRetry={onRetry}>
            {copy.primary}
          </RetryButton>
        )}
      />
    </div>
  )
}
