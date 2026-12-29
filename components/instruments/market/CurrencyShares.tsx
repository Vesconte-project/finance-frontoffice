import Link from 'next/link'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import LinkFigures from '@/components/instruments/LinkFigures'
import RankedBars from '@/components/instruments/RankedBars'
import MissingValue from '@/components/ui/MissingValue'
import { MIDDLE_CHANGE, type CurrencyShares as Data, type MonthsOf, type ShareMarket } from '@/lib/instruments/currencies'
import { formatInstrumentDate } from '@/lib/instruments/format'
import { doubtWords, linkValue, SCALE } from '@/lib/instruments/links'
import styles from './CurrencyShares.module.css'

const counted = (count: number) => `${count} month${count === 1 ? '' : 's'}`

/**
 * What stock markets did in the months a currency rose and in those it fell: two bars for each market, all on one scale.
 * Under them, how closely the two moved, with its range and its luck. Neither is said to do better because of the other.
 *
 * Usage: `<CurrencyShares name="Euro" said="the euro" markets={markets} none={null} />`
 */
export default function CurrencyShares({ name, said, markets, none }: Pick<Data, 'markets' | 'none'> & { name: string; /** The currency within a sentence. */ said: string }) {
  const title = `${name} and shares`
  if (none) return <InstrumentPanel title={title} note={none.note}><MissingValue variant="label" subject={title} reason={none.reason} /></InstrumentPanel>
  const middles = markets.flatMap(({ months }) => (months ? [months.rose.middle, months.fell.middle] : [])), scale = { max: Math.max(0, ...middles), min: Math.min(0, ...middles) }
  return (
    <InstrumentPanel title={title} meta="Middle monthly change" note={`Each market is counted in its own money. ${name} is counted against its trade basket. Of a link, ${SCALE}.`}>
      <ul className={styles.markets}>
        {markets.map((market) => <Market key={market.key} name={name} said={said} market={market} scale={scale} />)}
      </ul>
      <LinkFigures caption={`Links with ${said}, by month`} each="Months" rows={markets.flatMap(({ key, name: label, months }) => (months?.link ? [{ key, name: label, link: months.link }] : []))} />
    </InstrumentPanel>
  )
}

function Market({ name, said, market, scale }: { name: string; said: string; market: ShareMarket; scale: { min: number; max: number } }) {
  const { months } = market, row = (side: 'rose' | 'fell', { months: count, middle }: MonthsOf) => ({ key: side, name: `${name} ${side}`, basis: counted(count), value: middle })
  return (
    <li className={styles.market}>
      <div>
        <h3 className={styles.name}>{market.href ? <Link prefetch={false} href={market.href}>{market.name}</Link> : market.name}</h3>
        <p className={styles.basis}>In {market.money}{market.basis ? `, ${market.basis}` : ''}</p>
        {months ? <p className={styles.basis}>{formatInstrumentDate(months.since)} to {formatInstrumentDate(months.until)}{months.leftOut ? `, ${counted(months.leftOut)} left out` : ''}</p> : null}
      </div>
      {months ? (
        <>
          <RankedBars ariaLabel={`${market.name}, middle monthly change`} unit={MIDDLE_CHANGE} signed="neutral" even {...scale} rows={[row('rose', months.rose), row('fell', months.fell)]} />
          {months.link ? <><p className={styles.says}>Link with {said}: <strong>{linkValue(months.link.value)}</strong></p><p className={styles.basis}>{doubtWords(months.link)}</p></> : <p className={styles.says}>One of the two did not move, so there is no link to measure.</p>}
        </>
      ) : <MissingValue variant="label" subject={market.name} reason={market.missing ?? ''} />}
    </li>
  )
}
