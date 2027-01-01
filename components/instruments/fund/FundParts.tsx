'use client'

import dynamic from 'next/dynamic'
import Link from 'next/link'
import type { ReactNode } from 'react'
import FundPart from '@/components/instruments/fund/FundPart'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import ResearchChapter, { LeadStat, MissingLead } from '@/components/stocks/research/ResearchChapter'
import BeingBuilt from '@/components/ui/BeingBuilt'
import { useDisplayCurrencyParam } from '@/hooks/useDisplayCurrency'
import { formatFullDay } from '@/lib/format-date'
import type { FundAtlas, FundEvents, FundMultiple } from '@/lib/instruments/fund-parts'
import { formatMultiple } from '@/lib/valuation-reading'

/** The blocks of a fund's page that come when the reader gets near them, each with the code that draws it. */
type Of = { code: string; page: string }

const loading = () => <InstrumentPanel state="loading" minHeight="20rem" />
const ReportedLine = dynamic(() => import('@/components/stocks/research/ReportedLine'), { loading })
const CompanyAtlasPlace = dynamic(() => import('@/components/atlas/CompanyAtlasPlace'), { loading })
const EventTimeline = dynamic(() => import('@/components/stocks/events/EventTimeline'), { loading })
const FilingsList = dynamic(() => import('@/components/stocks/events/FilingsList'), { loading })

const chapter = (props: { id: string; label: string }) => function Around(inside: ReactNode) { return <ResearchChapter {...props}>{inside}</ResearchChapter> }
const dayOf = (date: string) => formatFullDay(date) ?? date

/** The price of the fund over what its companies earn, for one that has it. Nothing for a fund that has none, as one of bonds. */
export function PriceToEarnings({ code, page }: Of) {
  const label = 'Price to earnings'
  return (
    <FundPart<FundMultiple> code={code} part="multiple" ids={['multiples']} name={label} page={page} minHeight="0">
      {({ reading }) => {
        if (!reading) return null
        const { points, now } = reading, last = points.at(-1)!
        return (
          <ResearchChapter id="multiples" label={label} lead={now.state === 'value'
            ? <LeadStat value={formatMultiple(now.point.value)} context={`P/E today · as of ${dayOf(now.point.date)}`} />
            : <MissingLead label="P/E today" subject="P/E today" reason={now.state === 'unavailable' ? now.reason : null} />}>
            {points.length > 1
              ? <ReportedLine points={points} ended={now.state !== 'value'} format={formatMultiple} ariaLabel={`${label} of ${code}, ${dayOf(points[0]!.date)} to ${dayOf(last.date)}, with the highest point written on the line`} />
              : now.state === 'value' ? null : <p>The only earlier P/E we have is {formatMultiple(last.value)}, from {dayOf(last.date)}.</p>}
          </ResearchChapter>
        )
      }}
    </FundPart>
  )
}

/** The companies the fund moves with most, where it is on the weekly atlas. */
export function OnTheAtlas({ code, page }: Of) {
  const at = { id: 'related-companies', label: 'Related companies' }
  return (
    <FundPart<FundAtlas> code={code} part="atlas" name={at.label} page={page} minHeight="26rem" around={chapter(at)}>
      {({ at: place }) => (typeof place === 'object' ? <CompanyAtlasPlace panel={place.panel} hues={place.hues} page={page} /> : (
        <ResearchChapter {...at}>
          {place === 'account'
            ? <p><Link prefetch={false} href={`/sign-up?redirect_url=${encodeURIComponent(page)}`}>Create a free account</Link> to see where {code} sits on the market atlas and the companies it moves with.</p>
            : <BeingBuilt height={240}>{code} is not on this week’s market atlas yet. It appears once it has a year of trading history.</BeingBuilt>}
        </ResearchChapter>
      ))}
    </FundPart>
  )
}

/** One read for both, by the reader's currency. */
function Events({ code, page, ids, label, minHeight, children }: Of & { ids: readonly string[]; label: string; minHeight: string; children: (data: FundEvents) => ReactNode }) {
  const currency = useDisplayCurrencyParam()
  return <FundPart<FundEvents> code={code} part="events" ids={ids} query={currency ? `?currency=${encodeURIComponent(currency)}` : ''} name={label} page={page} minHeight={minHeight}>{children}</FundPart>
}

/** The dated events of the fund but its payouts, which are in Income, and what it filed. Neither has a place in a fund without it. */
export const EventsAndFilings = ({ code, page }: Of) => (
  <Events code={code} page={page} ids={['events', 'documents']} label="Events" minHeight="0">
    {({ events, details, closes, filings, today, now }) => {
      const others = events.filter(({ category }) => category !== 'dividends')
      return (
        <>
          {others.length ? <ResearchChapter id="events" label="Events on the price"><EventTimeline ticker={code} closes={closes} events={others} today={today} now={now} details={details} /></ResearchChapter> : null}
          {filings.length ? <ResearchChapter id="documents" label="Filings and documents"><FilingsList filings={filings} /></ResearchChapter> : null}
        </>
      )
    }}
  </Events>
)

/** The days a holder is paid for, on the price. */
export const PayoutDays = ({ code, page }: Of) => (
  <Events code={code} page={page} ids={['payout-dates']} label="Payout dates" minHeight="0">
    {({ events, details, closes, today, now }) => {
      const paid = events.filter(({ category }) => category === 'dividends')
      return paid.length ? <ResearchChapter id="payout-dates" label="Payout dates"><EventTimeline ticker={code} closes={closes} events={paid} today={today} now={now} details={details} /></ResearchChapter> : null
    }}
  </Events>
)
