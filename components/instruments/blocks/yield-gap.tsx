'use client'

import { useEffect, useState, type ReactNode } from 'react'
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
import { dataOf, heldOf, limitOf, useKeyedReads } from '@/hooks/useKeyedReads'
import type { Answer } from '@/lib/instruments/answer'
import { formatInstrumentDate } from '@/lib/instruments/format'
import { maturityName } from '@/lib/instruments/rates'
import { recountedNote } from '@/lib/instruments/recounted'
import type { BondsRelated, CountryGap, GapCountries, GapMissing, YieldGaps } from '@/lib/instruments/yield-gap'

/** A government's bonds beside those of other countries. */
type At = { name: string; page: string; first: Promise<Answer<unknown>>; /** The place that waits. */ waiting: ReactNode }

/** The one that is no country: the page's own curve, by the day, beside that of the euro area. */
const AREA = 'euro-area'
const MONTHLY = 'Average of each month, with interest counted once a year in both countries. Above zero, the first country pays more.'
/** Which of the two is taken away. */
const ABOVE = 'Above zero, this page’s yield is the higher one.'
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

const NOBODY: GapCountries = { own: null, others: [] }

/** One gap at a time. While another is read the one here stays, with its own name over it. */
function Gaps({ area, countries, opens, line, page }: YieldGaps & { line: string; page: string }) {
  const here = 'then' in countries ? null : countries, [came, setCame] = useState(here), { own, others } = here ?? came ?? NOBODY
  useEffect(() => { if ('then' in countries) countries.then(setCame, () => setCame(NOBODY)) }, [countries])
  const options = [...(area ? [{ key: AREA, label: 'Euro area' }] : []), ...others.map(({ key, name }) => ({ key, label: name }))], first = area ? AREA : opens!.key
  const [asked, choose] = useAddressChoice('gap', options.map(({ key }) => key), first)
  const { held, wanted, again, retry } = useKeyedReads<CountryGap>(opens ? { [opens.key]: heldOf(opens.came) } : {}, asked, asked === AREA ? null : `/api/instruments/${encodeURIComponent(`country:${own?.key}`)}/yield-gap?against=${encodeURIComponent(`country:${asked}`)}`)
  const [drawn, setDrawn] = useState(wanted ? first : asked), [turned, setTurned] = useState(false)
  if (!wanted && drawn !== asked) { setDrawn(asked); setTurned(true) }
  // The countries that come late find their list in its place; where none came, its room stays.
  const room = <ChoiceRow><ChoiceControl listed waits label="Country" options={[...options, { key: 'none', label: 'Country' }]} value={AREA} onChange={() => {}} /></ChoiceRow>
  const choice = options.length > 1 ? <ChoiceRow><ChoiceControl listed analyticsId="yields_against" label="Country" options={options} value={asked} onChange={(key) => { retry(key); choose(key) }} /></ChoiceRow>
    : here ? null : came ? <InPlaceOf place={room}>{null}</InPlaceOf> : room
  /** What is drawn, with its title and what is said of it aloud. */
  const shown = () => {
    if (drawn === AREA && area) {
      // Its name does not wait for that of the country: a longer one that came late could take a line more.
      const title = 'Gap to the euro area', term = maturityName(line)
      return { title, aloud: title, block: { of: line, term, ariaLabel: `${term} yield less the euro area’s`, line: area, gaps: area.gaps, note: `${area.note} ${ABOVE}` } }
    }
    const read = held[drawn], gap = dataOf(read)
    const title = `${own!.name} minus ${gap?.against ?? others.find(({ key }) => key === drawn)!.name}`, limit = limitOf(read)
    const instead = gap ? (gap.missing ? <MissingValue variant="label" subject={title} reason={WITHOUT[gap.missing]} /> : null)
      : limit ? <MarketLimit wait={limit.wait} signedIn={limit.signedIn} page={page} of="instrument" />
      : <StatePrompt id="company.failed" params={{ ticker: title }} actions={(copy) => <Button size="sm" onClick={() => again(drawn)} data-analytics-id="yields_gap_retry">{copy.primary}</Button>} />
    return { title, aloud: gap ? [title, gap.missing && WITHOUT[gap.missing]].filter(Boolean).join(': ') : `${title}: not loaded`, block: { term: '10-year', ariaLabel: `10-year yield, ${title}`, line: gap?.gap ?? UNSEEN, gaps: gap?.gap?.gaps, note: MONTHLY, instead } }
  }
  const { title, aloud, block } = shown()
  return (
    <>
      <YieldGap title={title} {...block} busy={wanted}>{choice}</YieldGap>
      <p className="sr-only" role="status">{turned && !wanted ? aloud : null}</p>
    </>
  )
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
        return <Related each="Months" label={label} name={name} said={`the ${name}`} line={came.line ?? undefined} connections={came.connections} note={`How alike the yields moved from month to month, ${formatInstrumentDate(came.from!)} to ${formatInstrumentDate(came.to!)}.${came.recounted ? ` ${recountedNote(came.recounted, name)}` : ''}`} />
      }}
    </Answered>
  )
}
