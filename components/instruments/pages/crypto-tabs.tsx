'use client'

import Columns from '@/components/charts/Columns'
import DotRows from '@/components/charts/DotRows'
import EntryExitGrid from '@/components/charts/EntryExitGrid'
import Answered from '@/components/instruments/Answered'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import MovedWith from '@/components/instruments/MovedWith'
import SwitchPanel from '@/components/instruments/SwitchPanel'
import MissingValue from '@/components/ui/MissingValue'
import type { ReactNode } from 'react'
import type { Answer } from '@/lib/instruments/answer'
import { formatInstrumentDate, formatInstrumentValue, listed } from '@/lib/instruments/format'
import type { BlockAt, CoinLinks, CoinMix, CoinPortfolio, CoinYears, DailyMoves, NoMixes } from '@/lib/instruments/markets'
import { moneyWords } from '@/lib/instruments/money-words'
import { MISSING_REASON } from '@/lib/missing-value'
import type { InstrumentUnit } from '@/lib/instruments/view'
import styles from './Market.module.css'

const MOVE = { kind: 'percent', decimals: 2 } as const

/** Five years back, as a buyer then would ask, or the coin's first whole year. */
const OWN_YEARS = 5
export function YearsBlock({ name, page, first, years }: BlockAt & { years: Promise<Answer<CoinYears>> }) {
  const title = 'Return per year'
  return (
    <Answered answer={years} name={title} ticker={name} page={page} first={first} limit="instrument" minHeight="30rem">
      {({ grid, money, missing }) => (
        <InstrumentPanel title={title} meta={`In ${moneyWords(money)}`}>
          {grid
            ? <EntryExitGrid key={money} ariaLabel={`${name}, return per year by year bought and sold`} data={grid} ownYear={Math.max(grid.from, grid.to - OWN_YEARS)} full={100} />
            : <MissingValue variant="label" subject={title} reason={missing ? 'No rate' : 'Too new'} />}
        </InstrumentPanel>
      )}
    </Answered>
  )
}

export function MovesBlock({ name, page, first, moves }: BlockAt & { moves: Promise<Answer<DailyMoves>> }) {
  const title = 'Usual daily move'
  return (
    <Answered answer={moves} name={title} ticker={name} page={page} first={first} limit="instrument" minHeight="20rem">
      {({ rows }) => (
        <InstrumentPanel title={title} meta="In US dollars, over 3 months">
          {rows.length ? (
            <DotRows
              ariaLabel={title} unit={MOVE} zero joined rowName="Asset" endName="Now, written"
              legend={[{ look: 'measureDot', label: 'Now' }, ...(rows.some(({ before }) => before !== null) ? [{ look: 'dot' as const, label: 'Five years ago' }] : [])]}
              rows={rows.map(({ key, name: asset, now, before }) => ({
                key, label: asset, end: formatInstrumentValue(now, MOVE),
                marks: [{ key: 'now', label: 'Now', value: now, look: 'measureDot' as const }, ...(before === null ? [] : [{ key: 'before', label: 'Five years ago', value: before, look: 'dot' as const }])],
              }))}
            />
          ) : <MissingValue variant="label" subject={title} reason="Too new" />}
        </InstrumentPanel>
      )}
    </Answered>
  )
}

export function LinksBlock({ name, page, first, links, waiting }: BlockAt & { links: Promise<Answer<CoinLinks | null>>; waiting: ReactNode }) {
  const title = 'Correlation'
  return (
    <Answered answer={links} name={title} ticker={name} page={page} first={first} limit="instrument" minHeight="26rem">
      {(data) => (data ? (
        <InstrumentPanel title={title} meta={data.money ? `Weekly moves, in ${moneyWords(data.money)}` : 'Weekly moves, each in its own currency'}>
          {data.found ? <MovedWith {...data.found} /> : <MissingValue variant="label" subject={title} reason={data.missing ? 'No rate' : MISSING_REASON.notAvailableNow} />}
        </InstrumentPanel>
      ) : waiting)}
    </Answered>
  )
}

/** Why a coin has no portfolio. What we lack is never said of the coin. */
const NO_MIXES: Readonly<Record<NoMixes, (name: string, money: string) => readonly [reason: string, why: string]>> = {
  few_years: (name) => ['Too new', `${name} does not have three whole calendar years of prices yet.`],
  price_gap: (name) => [MISSING_REASON.notAvailableNow, `We are missing some recent prices of ${name}.`],
  fund: () => [MISSING_REASON.notAvailableNow, 'We are missing prices of the world shares fund that this is measured with.'],
  other: (name) => [MISSING_REASON.notAvailableNow, `We cannot show this for ${name} right now.`],
  no_rate: (_, money) => ['No rate', `We are missing some exchange rates in ${money}.`],
}
const PERCENT = { kind: 'percent' } as const
/** The falls and the waits before the return: what a part of the coin cost comes before what it brought. */
const QUESTIONS: readonly { title: string; unit: InstrumentUnit; of: (mix: CoinMix) => number | null; /** Still running. */ open?: (mix: CoinMix) => boolean }[] = [
  { title: 'Worst fall', unit: PERCENT, of: ({ worst }) => worst },
  { title: 'Longest time below a high, weeks', unit: { kind: 'count' }, of: ({ below }) => below?.weeks ?? 0, open: ({ below }) => below?.over === false },
  { title: 'Return per year', unit: PERCENT, of: ({ yearly }) => yearly },
  { title: 'Swings from the coin', unit: PERCENT, of: ({ swings }) => swings },
]

/** What a small part of the coin did to a fund of world shares, in years that have passed. */
export function PortfolioBlock({ name, page, first, portfolio, waiting }: BlockAt & { portfolio: Promise<Answer<CoinPortfolio | null>>; waiting: ReactNode }) {
  const title = `Portfolio with ${name}`
  return (
    <Answered answer={portfolio} name={title} ticker={name} page={page} first={first} limit="instrument" minHeight="var(--mixes-room)" around={(inside) => <div className={styles.mixesRoom}>{inside}</div>}>
      {(data) => {
        if (!data) return waiting
        if (!data.mixes) {
          const [reason, why] = NO_MIXES[data.why](name, moneyWords(data.money))
          return <InstrumentPanel><div className={styles.said}><MissingValue variant="label" subject={title} reason={reason} /><p>{why}</p></div></InstrumentPanel>
        }
        const { fund, money, to, starts } = data.mixes, five = Number(to.slice(0, 4)) - OWN_YEARS
        return (
          <SwitchPanel
            key={money}
            metas={Object.fromEntries(starts.map(({ year, from }) => [String(year), `Part of ${name} in ${fund}, in ${moneyWords(money)}, ${formatInstrumentDate(from)} to ${formatInstrumentDate(to)}`]))}
            note={`What happened in these years, not a forecast and not advice. ${name} is brought back to its part each quarter. Costs and taxes are left out. Falls are measured between ends of weeks.`}
            choices={[{ key: 'start', label: 'Start', listed: true, defaultValue: String((starts.findLast(({ year }) => year <= five) ?? starts[0]).year), options: starts.map(({ year }) => ({ key: String(year), label: String(year) })) }]}
            views={Object.fromEntries(starts.map(({ year, mixes }) => [String(year), (
              <div key={year} className={styles.questions}>
                {QUESTIONS.map(({ title: question, unit, of, open }) => (
                  <section key={question} aria-label={question}>
                    <h3>{question}</h3>
                    <Columns
                      ariaLabel={question} unit={unit} series={[question]} height="11rem" itemName={`Part in ${name}`}
                      items={mixes.map((mix) => ({
                        key: String(mix.share), label: `${mix.share}%`, name: mix.share ? `With ${mix.share}%` : 'Fund alone', values: [of(mix)], missing: MISSING_REASON.notKnown, quiet: mix.share === 0,
                        ...(open?.(mix) ? { open: 'not back yet' } : {}),
                      }))}
                    />
                    {open && mixes.some(open) ? <p>Not back at its high yet: {listed(mixes.filter(open).map(({ share }) => (share ? `with ${share}%` : 'the fund alone')))}</p> : null}
                  </section>
                ))}
              </div>
            )]))}
          />
        )
      }}
    </Answered>
  )
}
