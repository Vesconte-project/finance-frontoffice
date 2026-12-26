import Link from 'next/link'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import RankedBars from '@/components/instruments/RankedBars'
import MissingValue from '@/components/ui/MissingValue'
import type { CurrencyShares as Data, MonthsOf, ShareMarket } from '@/lib/instruments/currencies'
import { formatInstrumentDate } from '@/lib/instruments/format'
import type { InstrumentUnit } from '@/lib/instruments/view'
import styles from './CurrencyShares.module.css'

const PERCENT: InstrumentUnit = { kind: 'percent' }
const counted = (count: number) => `${count} month${count === 1 ? '' : 's'}`

/**
 * What stock markets did in the months a currency rose and in those it fell: two bars for each market, all on one scale.
 * Only a market whose months tell the two sides apart is said to have done better on one.
 *
 * Usage: `<CurrencyShares name="Euro" said="the euro" markets={markets} none={null} />`
 */
export default function CurrencyShares({ name, said, markets, none }: Pick<Data, 'markets' | 'none'> & { name: string; /** The currency within a sentence. */ said: string }) {
  const title = `${name} and shares`
  if (none) return <InstrumentPanel title={title} note={none.note}><MissingValue variant="label" subject={title} reason={none.reason} /></InstrumentPanel>
  const middles = markets.flatMap(({ months }) => (months ? [months.rose.middle, months.fell.middle] : [])), scale = { max: Math.max(0, ...middles), min: Math.min(0, ...middles) }
  return (
    <InstrumentPanel title={title} meta="Middle monthly change" note={`Each market is counted in its own money. ${name} is counted against its trade basket.`}>
      <ul className={styles.markets}>
        {markets.map((market) => <Market key={market.key} name={name} said={said} market={market} scale={scale} />)}
      </ul>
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
          <RankedBars ariaLabel={`${market.name}, middle monthly change`} unit={PERCENT} signed="neutral" even {...scale} rows={[row('rose', months.rose), row('fell', months.fell)]} />
          <p className={styles.says}>{months.better ? `Did better in the months ${said} ${months.better}.` : 'These months do not tell the two sides apart.'}</p>
        </>
      ) : <MissingValue variant="label" subject={market.name} reason={market.missing ?? ''} />}
    </li>
  )
}
