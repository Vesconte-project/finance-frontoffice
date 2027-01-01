'use client'

import type { ReactNode } from 'react'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import MarketLimit from '@/components/stocks/MarketLimit'
import Button from '@/components/ui/Button'
import StatePrompt from '@/components/ui/StatePrompt'
import { dataOf, limitOf, useKeyedReads, type Held } from '@/hooks/useKeyedReads'
import { useNear } from '@/hooks/useNear'

/** What came of a part, or its place: on its way, over the reader's limit, or not loaded, with a way to ask again. */
export function PartOr<T extends object>({ held, name, page, minHeight, again, children }: { held: Held<T> | undefined; name: string; page: string; minHeight: string; again: () => void; children: (data: T) => ReactNode }) {
  const data = dataOf(held), limit = limitOf(held)
  if (data) return children(data)
  if (held === undefined) return <InstrumentPanel state="loading" minHeight={minHeight} />
  return (
    <InstrumentPanel state="notice" minHeight={minHeight}>
      {limit ? <MarketLimit wait={limit.wait} signedIn={limit.signedIn} page={page} of="company" />
        : <StatePrompt id="company.failed" params={{ ticker: name }} actions={(copy) => <Button size="sm" onClick={again} data-analytics-id="fund_part_retry">{copy.primary}</Button>} />}
    </InstrumentPanel>
  )
}

/**
 * A block of a fund's page that is asked for when the reader comes near it, so that the first visit asks the backend for no more
 * than it did. Its place is kept until then.
 *
 * Usage: `<FundPart<FundAtlas> code={code} part="atlas" name="Related companies" page={page} minHeight="24rem">{(data) => …}</FundPart>`
 */
export default function FundPart<T extends object>({ code, part, ids = [], query = '', name, page, minHeight, around = (inside) => inside, children }: {
  code: string; part: string; /** The ids of what it draws, for a link to it that comes before it. */ ids?: readonly string[]; /** "?currency=EUR". */ query?: string; name: string; page: string; minHeight: string
  /** The chapter it stands in until it is here, and when it does not come. What is drawn brings its own. */
  around?: (inside: ReactNode) => ReactNode
  children: (data: T) => ReactNode
}) {
  const [place, near] = useNear<HTMLDivElement>(), address = `/api/funds/${encodeURIComponent(code)}/${part}${query}`
  const { held, again } = useKeyedReads<T>({}, address, near ? address : null), here = held[address], data = dataOf(here)
  return <div ref={place} data-fund-part={part}>{data ? children(data) : <>{ids.map((id) => <span key={id} id={id} data-arrival-waits={here === undefined ? '' : undefined} />)}{around(near ? <PartOr held={here} name={name} page={page} minHeight={minHeight} again={() => again(address)}>{children}</PartOr> : <div style={{ minHeight }} />)}</>}</div>
}
