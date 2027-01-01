import type { ReactNode } from 'react'
import Link from 'next/link'
import { Star } from 'lucide-react'
import { Facts } from '@/components/companies/CompanyFacts'
import FigureIcon from '@/components/companies/FigureIcon'
import { hue } from '@/components/companies/FigureTile'
import { AheadCloud, AheadWords, EveryFigure, Source } from '@/components/companies/OpenCompany'
import OwnFigure from '@/components/companies/OwnFigure'
import YearLine, { yearLabel } from '@/components/companies/YearLine'
import { buttonClass } from '@/components/ui/Button'
import LoadingPulse from '@/components/ui/LoadingPulse'
import type { Size } from '@/components/companies/useSize'
import { valueOf, type Company } from '@/lib/companies/contract'
import { FIGURE_WORDS, whyMissing } from '@/lib/companies/figures'
import { writeOwn } from '@/lib/companies/format'
import { cn } from '@/lib/utils'
import type { WatchedFigure } from '@/lib/watched/figures'
import { missingUnseen, placeKnown, type WatchedCompany } from '@/lib/watched/order'
import type { WatchView } from '@/lib/watched/view'
import { LOADING, MISSING_HEADING, NO_FIGURES_WHY, sideOf, TAKE_OUT } from '@/lib/watched/words'
import type { WatchState } from './board'
import { useWatch, useYear, type FiguresHere } from './shared'
import styles from './OpenCompany.module.css'
import { companyHref } from '@/lib/instruments/href'

/**
 * A company open under its row, in the same columns: its year, where it stands in each figure
 * shown, or every figure while none is, and the ways out: its page, and off the list.
 */
export default function OpenCompany({ one, view, state, chosen, size, read, span }: {
  one: WatchedCompany
  view: WatchView
  state: WatchState
  chosen: number
  size: Size
  read: FiguresHere
  /** The columns of the table it goes over. */
  span: number
}) {
  const { ticker, company } = one
  const isAlone = state.saved.length === 1
  const isUnknown = read === 'ready' && !company
  const facts = company && <Facts company={placeKnown(one)!} withMarketCap={chosen > 0 && !view.figures.some(({ key }) => key === 'marketCap')} />
  return (
    <div role="row">
      <div role="cell" aria-colspan={span} className={styles.open} data-kind={chosen > 0 ? 'why' : 'figures'} aria-busy={read === 'loading' || undefined}>
        <div className={styles.company}>
          <Year ticker={ticker} />
          {company && !isAlone ? <Unseen company={company} view={view} state={state} /> : null}
          {isUnknown ? <p className={styles.reason}>{NO_FIGURES_WHY}</p> : null}
          {isAlone && chosen > 0 ? null : facts}
        </div>
        {company && chosen > 0 ? (
          <>
            <div className={styles.parts}>
              {view.figures.map((figure) => <Figure key={figure.key} one={one} company={company} figure={figure} view={view} state={state} />)}
            </div>
            {isAlone ? <div className={styles.below}>{facts}</div> : null}
          </>
        ) : null}
        {/* On a phone the figures over the list, and that they are on their way, are behind one line. */}
        {read === 'loading' && size === 'phone' ? <div className={styles.waiting}><LoadingPulse label={LOADING} /></div> : null}
        {/* Alone on the list, the figures over it already say this. */}
        {company && chosen === 0 && !(isAlone && size !== 'phone') ? <div className={styles.every}><EveryFigure company={company} place={one.place!} /></div> : null}
        <Ways one={one} state={state} withTabs={!isUnknown} />
      </div>
    </div>
  )
}

/** Opening the company asks for its year again when that failed; the row over it says so. */
function Year({ ticker }: { ticker: string }) {
  const read = useYear(ticker, true)
  if (read.status !== 'ready') return <div className={styles.year} aria-busy={read.status === 'loading' || undefined} />
  const { line, change } = read.year
  return line && line.length > 1 ? <div className={styles.year}><YearLine line={line} label={yearLabel(change?.span)} /></div> : null
}

/** The figures the ranking counts that this company does not have and the list does not show. */
function Unseen({ company, view, state }: { company: Company; view: WatchView; state: WatchState }) {
  const unseen = missingUnseen(company, view.order, state.ranking, view.figures)
  if (unseen.length === 0) return null
  return (
    <div className={styles.lack}>
      <p>{MISSING_HEADING}</p>
      {unseen.map((key) => <p key={key} className={styles.reason}>{whyMissing(key, company.values[key]?.reason ?? 'unavailable')}</p>)}
    </div>
  )
}

/** One figure in its column. Alone on the list, the company is ringed in the crowd over it: the words stand without a cloud. */
function Figure({ one, company, figure, view, state }: { one: WatchedCompany; company: Company; figure: WatchedFigure; view: WatchView; state: WatchState }) {
  const { key, slot } = figure
  const value = valueOf(company, key)
  const direction = sideOf(key, view.order, state.ranking)
  return (
    <div style={hue(figure)}>
      <p className={styles.name}>
        <FigureIcon figure={key} />
        {FIGURE_WORDS[key].name}
        {value === null ? null : <b><OwnFigure written={writeOwn(key, value)} /></b>}
      </p>
      {value === null
        ? <p className={styles.why}>{whyMissing(key, company.values[key]?.reason ?? 'unavailable')}</p>
        : <AheadWords company={company} figure={key} direction={direction} />}
      {state.saved.length === 1 ? null : <AheadCloud company={company} place={one.place!} figure={key} slot={slot} direction={direction} />}
      {value === null ? null : <Source company={company} figure={key} />}
    </div>
  )
}

const TABS = [['Fundamentals', 'fundamentals'], ['Financials', 'financials'], ['Valuation', 'valuation']] as const

/** The company's page, its tabs, and the star that takes it off the list: not while another change of the list is on its way. */
function Ways({ one: { ticker, name }, state: { saved, moving }, withTabs }: { one: WatchedCompany; state: WatchState; /** Only a company has them all. */ withTabs: boolean }): ReactNode {
  const { actions } = useWatch()
  const page = companyHref(ticker)
  const isChanging = moving?.failed === false
  return (
    <div className={styles.ways}>
      <Link prefetch={false} className={cn(buttonClass(), styles.toPage)} href={page}>Open company page</Link>
      {withTabs ? <p>{TABS.map(([label, tab]) => <Link key={tab} prefetch={false} href={`${page}/${tab}`}>{label}</Link>)}</p> : null}
      <button
        type="button"
        className={styles.takeOut}
        aria-label={`${TAKE_OUT}: ${name}`}
        data-at={`take-out:${ticker}`}
        data-once=""
        data-in-person=""
        aria-busy={(isChanging && moving.company.ticker === ticker) || undefined}
        aria-disabled={isChanging || undefined}
        onClick={() => actions.takeOut(saved.find((company) => company.ticker === ticker)!)}
      >
        <Star aria-hidden="true" />
        {TAKE_OUT}
      </button>
    </div>
  )
}
