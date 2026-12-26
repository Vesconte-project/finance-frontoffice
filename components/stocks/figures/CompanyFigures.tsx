'use client'

import Link from 'next/link'
import { useMemo, useRef, type ReactNode } from 'react'
import { useCompanyFigures } from '@/components/companies/useCompanyFigures'
import { useWait } from '@/components/companies/useWait'
import { useScrollRuntime } from '@/components/motion/ScrollRuntime'
import { buttonClass } from '@/components/ui/Button'
import RetryButton from '@/components/ui/RetryButton'
import StatePrompt from '@/components/ui/StatePrompt'
import { catalogueOf, type Catalogue } from '@/lib/companies/catalogue'
import { figureOf } from '@/lib/companies/company'
import { FIGURE_KEYS, valueOf, type Company } from '@/lib/companies/contract'
import { FIGURE_WORDS } from '@/lib/companies/figures'
import { stateCopy } from '@/lib/state-copy'
import FigureCloud from './FigureCloud'
import HoldPage from './HoldPage'
import { useClouds } from './useClouds'
import styles from './CompanyFigures.module.css'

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
  const catalogue = useMemo(() => (read.status === 'ready' ? catalogueOf(read.answer) : null), [read])
  const company = useMemo(() => catalogue?.find(ticker) ?? null, [catalogue, ticker])
  const { runtime } = useScrollRuntime()
  const blockRef = useRef<HTMLElement>(null)
  const titleRef = useRef<HTMLHeadingElement>(null)
  // The button that was pressed leaves with the message: the reader stays at the block.
  const askAgain = () => {
    titleRef.current?.focus({ preventScroll: true })
    retry()
  }

  const isPlaced = !catalogue || !company || catalogue.keys.some((key) => valueOf(company, key) !== null)
  let status: string | null = null
  let shown: ReactNode
  if (read.status === 'loading') {
    status = 'Loading figures'
    shown = <Places />
  } else if (read.status === 'failed') {
    status = stateCopy('company.figures.failed', { ticker }).title
    shown = <Failed ticker={ticker} againAt={read.againAt} onRetry={askAgain} />
  } else if (catalogue && company) {
    shown = <List catalogue={catalogue} company={company} />
  } else {
    status = stateCopy('company.figures.none', { ticker }).title
    shown = <None ticker={ticker} />
  }
  // An answer in words is shorter than the places it had: it takes its own height at once, and nothing under it moves.
  return (
    <HoldPage part={blockRef} scrollTo={(top, options) => runtime.scrollTo(top, options)}>
      <section
        ref={blockRef}
        className={`${styles.block} ph-no-capture`}
        aria-labelledby="figures-title"
        aria-busy={read.status === 'loading'}
        data-analytics-ignore=""
        data-company-figures={read.status}
      >
        <header className={styles.head}>
          <h2 id="figures-title" ref={titleRef} tabIndex={-1}>Figures</h2>
          {read.status === 'loading' || company ? <Key name={isPlaced ? name : null} /> : null}
        </header>
        <p className="sr-only" role="status">{status}</p>
        {shown}
      </section>
    </HoldPage>
  )
}

/** `name` is null for a company without a value in any figure: no ring stands in them, and no dot is lower. */
function Key({ name }: { name: string | null }) {
  return (
    <>
      <p className={styles.key}>One dot per company</p>
      {name === null ? null : (
        <p className={styles.key}>
          <span data-name=""><i data-ring="" />{name}</span>
          <span><i data-dot="lower" />Lower</span>
          <span><i data-dot="" />Same or higher</span>
        </p>
      )}
    </>
  )
}

/** Until the answer says which figures it offers, a place for each there can be, without a name that may not come. */
function Places() {
  return (
    <ul className={styles.list} aria-hidden="true">
      {FIGURE_KEYS.map((key) => (
        <li key={key} className={styles.figure}>
          <p className={styles.name}><i className={styles.wait} /></p>
          <p className={styles.about}>&nbsp;</p>
          <div className={styles.cloud} data-waiting="">
            <div className={styles.plot} />
            <div className={styles.axis} />
          </div>
          <div className={styles.says}>
            <p className={styles.stand}><i className={styles.wait} /></p>
            <p className={styles.source} />
          </div>
        </li>
      ))}
    </ul>
  )
}

function List({ catalogue, company }: { catalogue: Catalogue; company: Company }) {
  const { plotRef, drawn } = useClouds(catalogue, company)
  return (
    <ul className={styles.list}>
      {catalogue.keys.map((key, index) => {
        const said = figureOf(catalogue, company, key)
        return (
          <li key={key} className={styles.figure} data-figure={key} data-missing={said.value === null ? '' : undefined}>
            <h3 className={styles.name}>{FIGURE_WORDS[key].name}</h3>
            <p className={styles.about}>{FIGURE_WORDS[key].calculation}</p>
            {/* All the plots have one size: the first is measured for the others. */}
            <FigureCloud figure={key} said={said} catalogue={catalogue} company={company} drawn={drawn} plotRef={index === 0 ? plotRef : undefined} />
            <div className={styles.says}>
              <p className={styles.stand}>{said.value === null ? said.says[0] : <Together parts={said.says} />}</p>
              <p className={styles.source}><Together parts={said.from} /></p>
            </div>
          </li>
        )
      })}
    </ul>
  )
}

/** Things said together share a line or take one each. */
const Together = ({ parts }: { parts: readonly string[] }) => <span>{parts.map((part) => <span key={part}>{part}</span>)}</span>

/** The company is not one of those the site has figures for. */
function None({ ticker }: { ticker: string }) {
  return (
    <div className={styles.state}>
      <StatePrompt
        id="company.figures.none"
        params={{ ticker }}
        actions={(copy) => (
          <Link prefetch={false} href={`/stocks/${encodeURIComponent(ticker)}/fundamentals`} className={buttonClass({ variant: 'primary', size: 'sm' })}>
            {copy.primary}
          </Link>
        )}
      />
    </div>
  )
}

function Failed({ ticker, againAt, onRetry }: { ticker: string; againAt: number | null; onRetry: () => void }) {
  const wait = useWait(againAt)
  return (
    <div className={styles.state}>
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
