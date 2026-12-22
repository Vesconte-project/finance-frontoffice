import ScatterPath from '@/components/charts/ScatterPath'
import RankedBars from '@/components/instruments/RankedBars'
import type { OutsideCompany } from '@/lib/instruments/country'
import { formatInstrumentValue } from '@/lib/instruments/format'
import styles from './Country.module.css'

const PERCENT = { kind: 'percent' } as const
/** The largest sellers are named at rest. */
const NAMED = 6

/**
 * Companies based elsewhere by what this country is to them and what they are to it: the
 * share of their sales made here across, those sales in money up, a dot by market value.
 *
 * Phone: the same companies as bars of their sales here, five first, each with its share.
 *
 * Usage: `<OutsideCompanies country="Portugal" currency="EUR" rows={rows} />`
 */
export default function OutsideCompanies({ rows, country, currency }: { /** Most sales here first. */ rows: readonly OutsideCompany[]; country: string; currency: string }) {
  const money = { kind: 'money-compact', currency } as const
  const sales = `Sales in ${country}`, share = `${country}, share of their sales`
  return (
    <>
      <div className={styles.dots}>
        <ScatterPath
          ariaLabel={`Foreign companies by sales in ${country}`}
          itemName="Company"
          x={{ label: share, unit: PERCENT }}
          y={{ label: sales, unit: money }}
          sizeLabel="market value"
          sizeUnit={money}
          items={rows.map((row, index) => ({ key: row.key, name: row.name, short: row.name.replace(/^Qa /, ''), href: row.href, x: row.share, y: row.money, size: row.size, sizeValue: row.value, basis: `${row.sector} · ${row.based}`, standsOut: index < NAMED }))}
        />
      </div>
      <div className={styles.bars}>
        <RankedBars ariaLabel={sales} unit={money} rows={rows.map((row) => ({ key: row.key, name: row.name, href: row.href, value: row.money, basis: `${formatInstrumentValue(row.share, PERCENT)} of its sales · ${row.based}` }))} />
      </div>
    </>
  )
}
