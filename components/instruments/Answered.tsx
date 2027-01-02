'use client'

import { Suspense, use, useEffect, useState, type ReactNode } from 'react'
import ChoiceLink from '@/components/ui/ChoiceLink'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import MarketLimit from '@/components/stocks/MarketLimit'
import { buttonClass } from '@/components/ui/Button'
import RetryButton from '@/components/ui/RetryButton'
import StatePrompt from '@/components/ui/StatePrompt'
import { wantedAddress } from '@/lib/address-turn'
import type { Answer } from '@/lib/instruments/answer'
import { formatInstrumentDate } from '@/lib/instruments/format'
import { withViewParam } from '@/lib/view-params'

type Props<T> = {
  /** Sent by the server while it is still being read. One that was here as the page was laid out is given as it is: it is then in the page from the start. */
  answer: Promise<Answer<T>> | Answer<T>
  /** What does not load, in the state's words: "TLT", or the block's own title. */
  name: string
  /** Whose prices the block is drawn from: what the words name when they may not be shown. */
  ticker: string
  /** The address the reader is at, with its choices: where one over the limit comes back to, and one on a past day finds today. */
  page: string
  /** The tab's first block: when both reached the limit, have nothing of that day or may not show their prices, it says so once, for the page. */
  first?: Promise<Answer<unknown>>
  /** What the reader's limit counts, for its words. */
  limit?: 'company' | 'instrument'
  minHeight?: string
  /** Says what went wrong in one band, for a place that is not tall. */
  compact?: boolean
  /** Draws nothing until its answer comes, for a block that may have nothing to say: a place that then goes away moves the page. */
  quiet?: boolean
  /** What keeps its place while it is on its way, where that is more than its panel: a chapter with its choice. */
  waits?: ReactNode
  /** What stands around the block in every state: its chapter, its panel's heading. */
  around?: (inside: ReactNode) => ReactNode
  /** The block itself, whole. Null for one with nothing to say: it is then not on the page. */
  children: (data: T) => ReactNode
}

/**
 * One block that waits for its own answer, so a slow one holds back no other. Each way an answer can
 * fail is said in the site's own words, in the block's place and with its room, so that nothing below it moves.
 *
 * Usage: `<Answered answer={related} name="Related funds" ticker="TLT" page={page}>{(data) => <Related {...data} />}</Answered>`
 */
export default function Answered<T>(props: Props<T>) {
  useArrival(props.answer)
  const { around = (inside) => inside, minHeight, quiet, waits } = props
  // One in hand waits for nothing, but a limit, a day without figures and refused prices wait for what the first block says of them.
  if ('state' in props.answer && !(props.first && (props.answer.state === 'limit' || props.answer.state === 'unkept' || props.answer.state === 'refused'))) return <Came {...props} around={around} />
  return (
    <Suspense fallback={quiet ? null : waits ?? around(<InstrumentPanel state="loading" minHeight={minHeight} />)}>
      <Came {...props} around={around} />
    </Suspense>
  )
}

/**
 * Draws the block again when its answer comes while a choice is on its way, and with that takes over what the server sent of it. React
 * does it by itself, but not before the page of the choice is here: until then what came stands without its script, and a chart, which
 * only the browser draws, is an empty box. At any other time it is left to React, which keeps what the server sent.
 */
function useArrival(answer: object) {
  const [, setArrived] = useState<object | null>(null)
  useEffect(() => {
    if (!('then' in answer)) return
    let here = true
    const say = () => { if (here && wantedAddress() !== null) setArrived(answer) }
    void (answer as Promise<unknown>).then(say, say)
    return () => { here = false }
  }, [answer])
}

function Came<T>({ answer, name, ticker, page, first, limit, minHeight, compact, around = (inside) => inside, children }: Props<T>) {
  const came = 'state' in answer ? answer : use(answer)
  if (came.state === 'ready') return children(came.data)
  if (came.state === 'limit') return first && use(first).state === 'limit' ? null : around(
    <InstrumentPanel state="notice" minHeight={minHeight}><MarketLimit wait={came.wait} signedIn={came.signedIn} page={page} of={limit} compact={compact} /></InstrumentPanel>,
  )
  if (came.state === 'unkept') return first && use(first).state === 'unkept' ? null : around(
    <InstrumentPanel state="notice" minHeight={minHeight}>
      <StatePrompt compact={compact} id="instrument.day.unkept" params={{ day: formatInstrumentDate(came.day) }} actions={(copy) => <ChoiceLink chooses="known" prefetch={false} href={withViewParam(page, 'known', null)} className={buttonClass({ variant: 'primary', size: 'sm' })} data-analytics-id="instrument_block_today">{copy.primary}</ChoiceLink>} />
    </InstrumentPanel>,
  )
  // Prices that may not be shown are those of the whole page: the first block says it.
  if (came.state === 'refused' && first && use(first).state === 'refused') return null
  return around(
    <InstrumentPanel state="notice" minHeight={minHeight}>
      <StatePrompt
        compact={compact}
        {...(came.state === 'refused' ? { id: 'company.prices.failed', params: { ticker } } : { id: 'company.failed', params: { ticker: name } })}
        actions={(copy) => <RetryButton feedback={false} variant="primary" size="sm" analyticsId="instrument_block_retry">{copy.primary}</RetryButton>}
      />
    </InstrumentPanel>,
  )
}
