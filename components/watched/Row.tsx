import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode, type RefObject } from 'react'
import type { Size } from '@/components/companies/useSize'
import StoppedPrice from '@/components/companies/StoppedPrice'
import YearLine from '@/components/companies/YearLine'
import MissingValue from '@/components/ui/MissingValue'
import Skeleton from '@/components/ui/Skeleton'
import { FIGURE_WORDS, MISSING_WORD } from '@/lib/companies/figures'
import { writeChange } from '@/lib/companies/format'
import { placeOfListing } from '@/lib/exchange-names'
import { MISSING_REASON } from '@/lib/missing-value'
import { cn } from '@/lib/utils'
import { isFlat } from '@/lib/watched/columns'
import { missingUnseen, placeKnown, type WatchedCompany } from '@/lib/watched/order'
import type { WatchView } from '@/lib/watched/view'
import { LISTED_IN, SECTOR } from '@/lib/watched/words'
import type { YearRead } from '@/lib/watched/years'
import type { WatchState } from './board'
import Cells from './Cells'
import type { Column } from './columns'
import OpenCompany from './OpenCompany'
import { NO_PLACE, useWatch, useYear, type FiguresHere } from './shared'
import { CardStems } from './Stems'
import styles from './List.module.css'

/** Its price is asked for this far before its row comes to the screen. */
const NEAR = '300px'

function useNear(ref: RefObject<HTMLElement | null>): boolean {
  const [near, setNear] = useState(false)
  useEffect(() => {
    const row = ref.current
    if (!row || near) return
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) setNear(true)
    }, { rootMargin: NEAR })
    observer.observe(row)
    return () => observer.disconnect()
  }, [near, ref])
  return near
}

/** One company of the list, and its card while it is open. `children` are the lines that fall behind it. */
export default function Row({ one, view, state, columns, chosen, size, turn, read: figures, children }: {
  one: WatchedCompany
  view: WatchView
  state: WatchState
  /** Null until the crowds have their place. */
  columns: readonly Column[] | null
  chosen: number
  size: Size
  turn: number
  /** The figures of every company: a company without them cannot be told from one whose figures are on their way. */
  read: FiguresHere
  children: ReactNode
}) {
  const { actions, pointed } = useWatch()
  const ref = useRef<HTMLDivElement>(null)
  const { ticker, name, company } = one
  const place = one.place ?? NO_PLACE
  const isOpen = state.open === ticker
  const isLit = useSyncExternalStore(pointed.subscribe, () => pointed.get() === place, () => false)
  const year = useYear(ticker, useNear(ref))
  const unseen = missingUnseen(company, view.order, state.ranking, view.figures)
  const isShown = chosen > 0
  return (
    <div
      ref={ref}
      role="rowgroup"
      className={styles.item}
      style={{ '--turn': turn } as CSSProperties}
      data-company={ticker}
      data-place={place}
      data-open={isOpen ? '' : undefined}
      data-lit={isLit ? '' : undefined}
      data-unseen={unseen.length > 0 ? '' : undefined}
    >
      {children}
      <div className={styles.card}>
        <div role="row" className={styles.row} data-row="">
          <div role="rowheader" className={styles.id}>
            <button type="button" aria-expanded={isOpen} data-at={`company:${ticker}`} onClick={() => actions.toggleCompany(ticker)}>
              <span className={styles.words}>
                <span className={styles.name}>{name}</span>
                <span className={styles.code}>{ticker}</span>
                {unseen.map((key) => (
                  <MissingValue key={key} variant="label" reason={`${FIGURE_WORDS[key].name}: ${MISSING_WORD[company!.values[key]?.reason ?? 'unavailable']}`} className={styles.reason} />
                ))}
              </span>
            </button>
          </div>
          <Price read={year} open={isOpen} />
          {isShown ? <Cells one={one} figures={view.figures} grown={state.grown} columns={columns} size={size} here={figures === 'ready'} /> : figures === 'failed' ? null : <WhatItIs one={one} here={figures === 'ready'} />}
          {isOpen && isShown && columns && company && !isFlat(size, chosen) ? <CardStems columns={columns} shape={size} company={company} /> : null}
        </div>
        {isOpen ? <OpenCompany one={one} view={view} state={state} chosen={chosen} size={size} read={figures} span={2 + (isShown ? chosen : figures === 'failed' ? 0 : 2)} /> : null}
      </div>
    </div>
  )
}

/** The past year as a small line, the price and its change. */
function Price({ read, open }: { read: YearRead; open: boolean }) {
  const isStopped = read.status === 'ready' && Boolean(read.year.listingMark)
  return (
    <div role="cell" className={styles.quote} aria-busy={read.status === 'loading' || undefined} data-stopped={isStopped ? '' : undefined}>
      <span className={styles.spark}>
        {read.status === 'ready' && !open && read.year.line && read.year.line.length > 1 ? <YearLine line={read.year.line} /> : null}
      </span>
      <span className={styles.price}>
        {read.status === 'loading' ? <Loading /> : read.status === 'failed' ? <MissingValue variant="label" subject="Price" reason={MISSING_REASON.notLoaded} className={styles.reason} /> : <Quote {...read.year} open={open} />}
      </span>
    </div>
  )
}

const Loading = () => (
  <>
    <Skeleton className="my-1 h-3 w-14 rounded-[4px]" />
    <Skeleton className="h-2.5 w-10 rounded-[4px]" />
  </>
)

/** From here on a price is written smaller, to stay clear of what stands before it: "$712345.00". */
const LONG_PRICE = 10
/** It breaks in one place: "+24% since" over "Sep 2026". */
const sinceWhen = (span: string) => `\u00a0${span.replace(/ (?=\d)/, '\u00a0')}`

function Quote({ price, listingMark, change, line, open }: Extract<YearRead, { status: 'ready' }>['year'] & { open: boolean }) {
  if (listingMark) return <StoppedPrice mark={listingMark} className={cn(styles.reason, styles.stopped)} />
  return (
    <>
      {price ? <b data-long={price.length >= LONG_PRICE ? '' : undefined}><span className="sr-only">Price </span>{price}</b> : <MissingValue variant="label" subject="Price" reason={MISSING_REASON.notAvailableNow} className={styles.reason} />}
      {change ? (
        <small>
          <span className="sr-only">{change.span === '1Y' ? 'one year ' : ''}</span>{writeChange(change.percent)}
          {change.span === '1Y' ? (open ? <span aria-hidden="true">{'\u00a0·\u00a01Y'}</span> : null) : sinceWhen(change.span)}
        </small>
      ) : <MissingValue variant="label" subject="One year" reason={line ? MISSING_REASON.notAvailableNow : MISSING_REASON.notLoaded} className={styles.reason} />}
    </>
  )
}

/** Before a figure is chosen: what the company is. */
function WhatItIs({ one, here }: { one: WatchedCompany; here: boolean }) {
  const company = placeKnown(one)
  const words = company ? [company.sector, placeOfListing(company)] : [null, null]
  return [SECTOR, LISTED_IN].map((name, index) => (
    <div key={name} role="cell" className={styles.what}>
      {words[index] ?? (here ? <MissingValue variant="label" subject={name} reason={MISSING_REASON.notKnown} /> : null)}
    </div>
  ))
}
