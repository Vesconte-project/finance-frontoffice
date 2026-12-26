'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import Answered from '@/components/instruments/Answered'
import { ChoiceControl, ChoiceRow } from '@/components/instruments/Choice'
import InPlaceOf from '@/components/instruments/InPlaceOf'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import Related from '@/components/instruments/Related'
import { YieldGap } from '@/components/instruments/bonds/YieldBlocks'
import MarketLimit from '@/components/stocks/MarketLimit'
import ResearchChapter from '@/components/stocks/research/ResearchChapter'
import Button from '@/components/ui/Button'
import MissingValue from '@/components/ui/MissingValue'
import StatePrompt from '@/components/ui/StatePrompt'
import { useAddressChoice } from '@/hooks/useAddressChoice'
import type { Answer } from '@/lib/instruments/answer'
import { formatInstrumentDate } from '@/lib/instruments/format'
import { maturityName } from '@/lib/instruments/rates'
import { readMoreRows, stateAfter, type RowsState } from '@/lib/instruments/read-rows'
import type { BondsRelated, CountryGap, GapMissing, YieldGaps } from '@/lib/instruments/yield-gap'
import styles from './Yields.module.css'

/** A government's bonds beside those of other countries. */
type At = { name: string; page: string; first: Promise<Answer<unknown>>; /** The place that waits. */ waiting: ReactNode }

/** The one that is no country: the page's own curve, by the day, beside that of the euro area. */
const AREA = 'euro-area'
const MONTHLY = 'Average of each month, with interest counted once a year in both countries. Above zero, the first country pays more.'
const WITHOUT: Readonly<Record<GapMissing, string>> = { no_source: 'No source', not_alike: 'Counted differently', few_in_common: 'Too few shared months' }

/** A line laid out unseen: the room of one that is on its way, or that there is not. */
const UNSEEN = { series: { key: 'gap', label: 'Gap', points: [{ date: '2000-01', value: 1 }, { date: '2001-01', value: 2 }] }, ranges: ['1Y', '5Y', '10Y', 'All'].map((key) => ({ key, from: '2000-01', changes: [] })) }
const unseen = (
  <YieldGap title="Gap between countries" term="10-year" ariaLabel="" line={UNSEEN} note={MONTHLY}>
    <ChoiceRow><ChoiceControl listed waits label="Country" options={[{ key: 'one', label: 'Country' }, { key: 'other', label: 'Country' }]} value="one" onChange={() => {}} /></ChoiceRow>
  </YieldGap>
)

/** `null` for bonds that nobody can compare. */
export function GapBlock({ gaps, line, waiting, ...at }: At & { gaps: Promise<Answer<YieldGaps | null>> | Answer<YieldGaps | null>; line: string }) {
  const around = (inside: ReactNode) => <InPlaceOf place={unseen}>{inside}</InPlaceOf>
  return (
    <Answered answer={gaps} ticker={at.name} {...at} name="Gap between countries" limit="instrument" around={around}>
      {(came) => (came ? <Gaps {...came} line={line} page={at.page} /> : 'state' in gaps ? waiting : around(waiting))}
    </Answered>
  )
}

type Held = CountryGap | RowsState
const heldOf = (came: Answer<CountryGap>): Held => (came.state === 'ready' ? came.data : came.state === 'limit' ? { wait: came.wait, signedIn: came.signedIn } : 'failed')

/** The gaps read so far, by country: each is asked for once, when it is chosen. */
function useCountryGaps(own: string | undefined, opens: YieldGaps['opens'], asked: string) {
  const [held, setHeld] = useState<Readonly<Record<string, Held>>>(opens ? { [opens.key]: heldOf(opens.came) } : {}), reading = useRef(new Set<string>())
  const wanted = asked !== AREA && !Object.hasOwn(held, asked)
  useEffect(() => {
    if (!wanted || reading.current.has(asked)) return
    reading.current.add(asked)
    readMoreRows<CountryGap>(`/api/instruments/${encodeURIComponent(`country:${own}`)}/yield-gap?against=${encodeURIComponent(`country:${asked}`)}`)
      .catch((error): Held => stateAfter(error))
      .then((came) => { reading.current.delete(asked); setHeld((before) => ({ ...before, [asked]: came })) })
  }, [own, asked, wanted])
  const again = (key: string) => setHeld((before) => Object.fromEntries(Object.entries(before).filter(([one]) => one !== key)))
  return { held, wanted, again }
}

/** One gap at a time. While another is read the one here stays, with its own name over it. */
function Gaps({ own, area, others, opens, line, page }: YieldGaps & { line: string; page: string }) {
  const options = [...(area ? [{ key: AREA, label: 'Euro area' }] : []), ...others.map(({ key, name }) => ({ key, label: name }))], first = area ? AREA : opens!.key
  const [asked, choose] = useAddressChoice('gap', options.map(({ key }) => key), first)
  const { held, wanted, again } = useCountryGaps(own?.key, opens, asked)
  const [drawn, setDrawn] = useState(wanted ? first : asked)
  if (!wanted && drawn !== asked) setDrawn(asked)
  const choice = options.length > 1 ? <ChoiceRow><ChoiceControl listed analyticsId="yields_against" label="Country" options={options} value={asked} onChange={choose} /></ChoiceRow> : null
  const inside = () => {
    if (drawn === AREA && area) {
      const title = own ? `${own.name} minus euro area` : 'Gap to the euro area', term = maturityName(line)
      return <YieldGap key={line} title={title} term={term} ariaLabel={`${term} yield less the euro area’s`} line={area} gaps={area.gaps} note={area.note}>{choice}</YieldGap>
    }
    const came = held[drawn], gap = came && typeof came === 'object' && 'against' in came ? came : null
    const title = `${own!.name} minus ${gap?.against ?? others.find(({ key }) => key === drawn)!.name}`
    const instead = gap ? (gap.missing ? <MissingValue variant="label" subject={title} reason={WITHOUT[gap.missing]} /> : null)
      : came && typeof came === 'object' && 'wait' in came ? <MarketLimit wait={came.wait} signedIn={came.signedIn} page={page} of="instrument" />
      : <StatePrompt id="company.failed" params={{ ticker: title }} actions={(copy) => <Button size="sm" onClick={() => again(drawn)} data-analytics-id="yields_gap_retry">{copy.primary}</Button>} />
    return (
      <YieldGap title={title} term="10-year" ariaLabel={`10-year yield, ${title}`} line={gap?.gap ?? UNSEEN} gaps={gap?.gap?.gaps} note={MONTHLY} instead={instead}>{choice}</YieldGap>
    )
  }
  return <div className={styles.gap} aria-busy={wanted || undefined}>{inside()}</div>
}

const NONE: Readonly<Record<NonNullable<BondsRelated['missing']>, string>> = { no_source: 'No source', not_monthly: 'Not monthly', ended: 'No recent figure', few_countries: 'Too few countries' }

/** The countries whose yields moved most like this one's. `null` for bonds that several countries share, and from a backend that knows none. */
export function RelatedBonds({ related, waiting, ...at }: At & { related: Promise<Answer<BondsRelated | null>> | Answer<BondsRelated | null> }) {
  const label = 'Related government bonds', chapter = (inside: ReactNode) => <ResearchChapter id="related" label={label}>{inside}</ResearchChapter>
  return (
    <Answered answer={related} ticker={at.name} {...at} name={label} limit="instrument" minHeight="40rem" around={chapter}>
      {(came) => {
        if (!came) return waiting
        if (came.missing) return chapter(<InstrumentPanel><MissingValue variant="label" subject={label} reason={NONE[came.missing]} /></InstrumentPanel>)
        const name = `${came.own} 10-year`
        return <Related label={label} name={name} said={`the ${name}`} line={came.line ?? undefined} connections={came.connections} note={`How alike the yields moved from month to month, ${formatInstrumentDate(came.from!)} to ${formatInstrumentDate(came.to!)}.`} />
      }}
    </Answered>
  )
}
