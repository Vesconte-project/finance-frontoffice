'use client'

import { Suspense, use, type ReactNode } from 'react'
import Link from 'next/link'
import ChoiceLink from '@/components/ui/ChoiceLink'
import DensityStrips from '@/components/charts/DensityStrips'
import Answered from '@/components/instruments/Answered'
import InPlaceOf from '@/components/instruments/InPlaceOf'
import InstrumentHero from '@/components/instruments/InstrumentHero'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import CurrencyShares from '@/components/instruments/market/CurrencyShares'
import RankedBars from '@/components/instruments/RankedBars'
import Related from '@/components/instruments/Related'
import SwitchPanel from '@/components/instruments/SwitchPanel'
import ResearchChapter from '@/components/stocks/research/ResearchChapter'
import { buttonClass } from '@/components/ui/Button'
import MissingValue from '@/components/ui/MissingValue'
import StatePrompt from '@/components/ui/StatePrompt'
import type { Answer } from '@/lib/instruments/answer'
import type { CurrencyChanges, CurrencyRelated, CurrencyShares as Shares, CurrencyStudy, CurrencyUsers, NoFigure, ShareMarket } from '@/lib/instruments/currencies'
import { formatInstrumentDate, listed } from '@/lib/instruments/format'
import { moneyWords } from '@/lib/instruments/money-words'
import { RECOUNTED_ALONE } from '@/lib/instruments/recounted'
import { withViewParam } from '@/lib/view-params'
import styles from './Currency.module.css'

/** The blocks of a currency that have figures, one for each place of `being-built.ts`. Each waits for its own answer. */
type At = {
  name: string
  /** The code of the reader's money. */
  money: string
  /** The address the reader is at. */
  page: string
  /** The same in the page's own money, for a reader who chose another. */
  home: string | null
  /** The tab's first answer, which says for all of them that a limit is reached. */
  first: Promise<Answer<unknown>>
}

const WHY: Readonly<Record<NoFigure, string>> = { no_rate: 'No rate', no_basket: 'No trade basket' }

/** Why the page has no rate, and the way to one. */
function NoRate({ missing, name, money, home }: { missing: NoFigure } & Pick<At, 'name' | 'money' | 'home'>) {
  return (
    <InstrumentPanel minHeight="20rem">
      <StatePrompt
        {...(missing === 'no_basket' ? { id: 'currency.basket.none', params: { name } } : { id: 'currency.rate.none', params: { name: moneyWords(money) } })}
        actions={(copy) => (home ? <Link prefetch={false} href={home} className={buttonClass({ variant: 'primary', size: 'sm' })} data-analytics-id="currency_in_dollars">{copy.primary}</Link> : null)}
      />
    </InstrumentPanel>
  )
}

export function RateChapter({ name, money, home, page, study, none, waiting }: Omit<At, 'first'> & { study: Promise<Answer<CurrencyStudy>>; /** It is known to have no basket to be read against: that is said at once, with nothing to wait for. */ none: boolean; waiting: ReactNode }) {
  const around = (inside: ReactNode) => <ResearchChapter id="study" label="Exchange rate"><div className={styles.rate}>{inside}</div></ResearchChapter>
  if (none) return around(<NoRate missing="no_basket" name={name} money={money} home={home} />)
  return (
    <Answered answer={study} name={name} ticker={name} page={page} limit="instrument" minHeight="var(--rate-height)" around={around}>
      {({ chapter, missing }) => (chapter ? <InstrumentHero label="Exchange rate" view={chapter.view} context={chapter.context} readings={waiting} /> : around(<NoRate missing={missing ?? 'no_rate'} name={name} money={money} home={home} />))}
    </Answered>
  )
}

/** Nothing is turned upside down: each of the others is counted in this one, as the backend sends it. */
export function ChangesBlock({ name, page, first, changes, code }: At & { changes: Promise<Answer<CurrencyChanges>>; code: string | null }) {
  const title = 'Change by currency'
  return (
    <Answered answer={changes} name={title} ticker={name} page={page} first={first} limit="instrument" minHeight="40rem">
      {({ missing, periods, date }) => (missing || !date ? <InstrumentPanel title={title}><MissingValue variant="label" subject={title} reason={WHY[missing ?? 'no_rate']} /></InstrumentPanel> : (
        <SwitchPanel
          title={title}
          meta={`Each in ${moneyWords(code ?? '')}, to ${formatInstrumentDate(date)}`}
          choices={[{ key: 'period', label: 'Period', defaultValue: '1Y', options: Object.keys(periods).map((key) => ({ key, label: key })) }]}
          views={Object.fromEntries(Object.entries(periods).map(([key, rows]) => [key, <RankedBars key={key} ariaLabel={`Change of each currency in ${moneyWords(code ?? '')}, ${key}`} unit={{ kind: 'percent' }} signed="price" rows={rows} ends={['Fell', 'Rose']} bothEnds flows />]))}
        />
      ))}
    </Answered>
  )
}

export function LevelsBlock({ name, page, first, study }: At & { study: Promise<Answer<CurrencyStudy>> }) {
  const title = 'Days at each rate'
  return (
    <Answered answer={study} name={title} ticker={name} page={page} first={first} limit="instrument" minHeight="24rem">
      {({ levels, missing, chapter }) => (
        <InstrumentPanel title={title} meta={levels?.of}>
          {levels && !levels.rows.length && chapter?.view.series[0].breaks ? <MissingValue variant="label" subject={title} reason={RECOUNTED_ALONE} /> : levels ? <DensityStrips ariaLabel={title} unit={levels.unit} value={levels.value} valueLabel={formatInstrumentDate(levels.date)} rows={levels.rows} /> : <MissingValue variant="label" subject={title} reason={WHY[missing ?? 'no_rate']} />}
        </InstrumentPanel>
      )}
    </Answered>
  )
}

/** Within a sentence: "the euro", "the Swiss franc". */
const inSentence = (name: string) => `the ${name.includes(' ') ? name : name.toLowerCase()}`
/** A market as tall as any: laid out unseen, it is the room of one that is still being read. */
const ROOM: ShareMarket = { key: 'room', name: 'Stock market', money: moneyWords('USD'), basis: 'without dividends', missing: null, months: { since: '1996-09', until: '2026-09', leftOut: 10, rose: { months: 100, middle: -1 }, fell: { months: 100, middle: 1 }, link: { value: -0.3, low: -0.42, high: -0.19, right: 95, luck: 12, compared: 3, rows: 200, cases: 200 } } }

/**
 * The answer is its own and can be the last to come, with chapters under it: while it is read, and if it does not load, the block is
 * as tall as with all the markets the backend can send, the dollar's three or the two of any other.
 */
export function SharesBlock({ name, page, first, shares, code, waiting }: At & { shares: Promise<Answer<Shares | null>>; code: string | null; waiting: ReactNode }) {
  const title = `${name} and shares`, said = inSentence(name)
  const room = <CurrencyShares name={name} said={said} none={null} markets={(code === 'USD' ? [1, 2, 3] : [1, 2]).map((key) => ({ ...ROOM, key: `${key}` }))} />
  const around = (inside: ReactNode) => <InPlaceOf place={room}>{inside}</InPlaceOf>
  return (
    <Answered answer={shares} name={title} ticker={name} page={page} first={first} limit="instrument" around={around}>
      {(came) => (came ? <CurrencyShares name={name} said={said} {...came} /> : waiting)}
    </Answered>
  )
}

export function RelatedChapter({ name, money, page, first, related, code }: At & { code: string | null; related: Promise<Answer<CurrencyRelated>> }) {
  const label = 'Related currencies', around = (inside: ReactNode) => <ResearchChapter id="related" label={label}>{inside}</ResearchChapter>, inMoney = moneyWords(money)
  return (
    <Answered answer={related} name={label} ticker={name} page={page} first={first} limit="instrument" minHeight="40rem" around={around}>
      {({ connections, line, own, still }) => {
        if (!own) return around(<InstrumentPanel><StatePrompt id="currency.related.tied" params={{ name: inMoney }} actions={(copy) => (code ? <ChoiceLink chooses="currency" prefetch={false} href={withViewParam(page, 'currency', code)} className={buttonClass({ variant: 'primary', size: 'sm' })} data-analytics-id="currency_in_basket">{copy.primary}</ChoiceLink> : null)} /></InstrumentPanel>)
        return <Related label={label} name={name} said={inSentence(name)} line={line ?? undefined} connections={connections} note={still.length ? `In ${inMoney}, ${listed(still)} ${still.length > 1 ? 'move' : 'moves'} less than 0.1% in a typical week, so ${still.length > 1 ? 'they are' : 'it is'} not drawn.` : undefined} />
      }}
    </Answered>
  )
}

type Users = At & { users: Promise<Answer<CurrencyUsers>> }
/** Last on the page and not announced while it is read: for a currency tied to no country it is never there. */
export function UsersChapter(props: Users) {
  return <Suspense fallback={null}><Users {...props} /></Suspense>
}

function Users({ name, page, first, users }: Users) {
  const came = use(users), label = 'Countries that use it'
  if (came.state === 'ready' && !came.data.length) return null
  return (
    <Answered answer={users} name={label} ticker={name} page={page} first={first} limit="instrument" around={(inside) => <ResearchChapter id="users" label={label}>{inside}</ResearchChapter>}>
      {(countries) => (
        <ResearchChapter id="users" label={label}>
          <InstrumentPanel>
            <ul className={styles.countries} aria-label={label}>
              {countries.map((country) => <li key={country.href}><Link prefetch={false} href={country.href}>{country.name}</Link></li>)}
            </ul>
          </InstrumentPanel>
        </ResearchChapter>
      )}
    </Answered>
  )
}
