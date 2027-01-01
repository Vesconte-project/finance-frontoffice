'use client'

import { useRef, useState, type ReactNode } from 'react'
import MarketLimit from '@/components/stocks/MarketLimit'
import Button from '@/components/ui/Button'
import StatePrompt from '@/components/ui/StatePrompt'
import { withPage, type DrawnList, type PagedList } from '@/lib/instruments/country-companies'
import { readMoreRows, stateAfter, type RowsState } from '@/lib/instruments/read-rows'
import styles from './CountryCompanies.module.css'

/** Rows of a page, the backend's own number. */
const PAGE = 100

/**
 * A list of companies, a hundred at a time, in the orders and the parts that the backend works out over all of them. While
 * other rows are read the ones here stay; when they do not come the choices go back to what is drawn. Every list of
 * companies on a page is read here.
 */
export function usePagedList<Ask extends { page: number }, List extends PagedList>({ start, first, words, address, page, analytics, onDrawn }: {
  /** What `first` was asked for. */
  start: Ask
  first: List
  /** What is asked, as the site's own `address` takes it. */
  words: (ask: Ask) => string
  address: string
  /** The address the reader is at. */
  page: string
  analytics: string
  /** After another choice, or its next page, is drawn: what it was asked for. */
  onDrawn?: (ask: Ask) => void
}): DrawnList<Ask, List> & {
  /** The list changed while it was read. */
  again?: boolean
  /** What the choices say: what was asked for while it is on its way. */
  shown: Ask
  busy: boolean
  read: (ask: Ask) => void
  /** Another choice that did not load, over the rows; the next page says so in `more`, under them. */
  failed: ReactNode
  more: ReactNode
  /** The reader's limit, when it is reached. */
  limit: ReactNode
} {
  const [drawn, setDrawn] = useState<DrawnList<Ask, List> & { again?: boolean }>({ ask: start, list: first })
  const [asked, setAsked] = useState<Ask>(start), [state, setState] = useState<RowsState>('idle')
  /** The first page of each choice, and the last one asked for: an answer to an earlier one is not drawn. */
  const held = useRef(new Map([[words(start), first]])), turn = useRef(0)
  const { ask, list } = drawn, busy = state === 'busy'

  const draw = (came: typeof drawn) => { setDrawn(came); setState('idle'); onDrawn?.(came.ask) }
  async function read(next: Ask) {
    const own = ++turn.current, known = held.current.get(words(next))
    setAsked(next)
    if (known) { draw({ ask: next, list: known }); return }
    setState('busy')
    try {
      const readPage = (one: Ask) => readMoreRows<List>(`${address}?${words(one)}`)
      const came = await withPage(drawn, next, await readPage(next), readPage)
      // The first pages of the other choices were read from the copy that is gone.
      if (came.again) held.current.clear()
      if (came.ask.page === 0) held.current.set(words(came.ask), came.list)
      if (own !== turn.current) return
      draw(came)
    } catch (error) {
      if (own === turn.current) setState(stateAfter(error))
    }
  }
  const left = list.count - (ask.page + 1) * PAGE, turning = busy && asked.page > 0
  const failed = state === 'failed' ? <StatePrompt compact id="company.failed" params={{ ticker: asked.page ? 'The next rows' : 'That list' }} actions={(copy) => <Button size="sm" onClick={() => read(asked)} data-analytics-id={`${analytics}_retry`}>{copy.primary}</Button>} /> : null
  return {
    ...drawn, shown: busy ? asked : ask, busy, read,
    failed: asked.page === 0 ? failed : null,
    more: left > 0 ? (
      <div className={styles.more} aria-live="polite">
        {asked.page > 0 && failed ? failed : <Button variant="secondary" size="sm" aria-disabled={busy} onClick={() => { if (!busy) read({ ...ask, page: ask.page + 1 }) }} data-analytics-id={`${analytics}_more`}>{turning ? 'Loading' : `Show ${Math.min(PAGE, left).toLocaleString('en-US')} more`}</Button>}
      </div>
    ) : null,
    limit: typeof state === 'object' ? <MarketLimit {...state} page={page} of="instrument" compact /> : null,
  }
}
