import Link from 'next/link'
import shades from '@/components/charts/PartShades.module.css'
import type { BondFund } from '@/lib/instruments/bonds'
import ShowAll from '@/components/instruments/ShowAll'
import { lateRows } from '@/lib/instruments/rows'
import { formatInstrumentValue } from '@/lib/instruments/format'
import { orderedShades } from '@/lib/instruments/parts'
import { cn } from '@/lib/utils'
import styles from './FundRows.module.css'

const SCALE = [0, 10, 20, 30]

/**
 * Funds that hold bonds, each with a drawing of what is inside: the years to repayment it
 * buys on one scale, or its mix by quality when `qualities` are given, safest first and lightest.
 *
 * Usage: `<FundRows ariaLabel="Funds of US government bonds" funds={funds} />`
 */
export default function FundRows({ funds, qualities, ariaLabel }: { funds: readonly BondFund[]; qualities?: readonly string[]; ariaLabel: string }) {
  const last = qualities ? 'Average years' : 'In US'
  const shade = orderedShades(qualities?.length ?? 0)
  const late = lateRows(funds.length)
  const percent = (value: number, decimals = 2) => formatInstrumentValue(value, { kind: 'percent', decimals })
  return (
    <div className={styles.root}>
      {qualities ? <ul className={styles.key} aria-label="Quality, safest first"><li>Safer</li>{qualities.map((quality, index) => <li key={quality}><i className={cn(shades.shade, shades.swatch)} data-shade={shade[index]} aria-hidden="true" />{quality}</li>)}<li>Riskier</li></ul> : null}
      <div>
        <div className={styles.head} aria-hidden="true">
          <span>Fund</span>
          {qualities ? <span>Quality of its bonds</span> : <span className={styles.scale}>{SCALE.map((years) => <span key={years} style={{ left: `${(years / 30) * 100}%` }}>{years === 0 ? '0 years' : years}</span>)}</span>}
          <span>Yield</span><span>Yearly cost</span><span>{last}</span>
        </div>
        <ShowAll late={late}>
          <ul className={styles.list} aria-label={ariaLabel}>
            {funds.map((fund, index) => (
              <li key={fund.key} data-late={late[index]}>
                <div className={styles.row}>
                  {fund.href ? <Link prefetch={false} href={fund.href} className={styles.name}>{fund.name}</Link> : <span className={styles.name}>{fund.name}</span>}
                  {qualities && fund.mix ? (
                    <span className={styles.mix} role="img" aria-label={qualities.map((quality, index) => `${quality} ${fund.mix![index]}%`).join(', ')}>
                      {fund.mix.map((share, index) => (share > 0 ? <i key={qualities[index]} className={shades.shade} data-shade={shade[index]} style={{ flexGrow: share, flexBasis: 0 }} title={`${qualities[index]} ${share}%`} /> : null))}
                    </span>
                  ) : (
                    <span className={styles.track} role="img" aria-label={`Bonds of ${fund.from} to ${fund.to} years`}>
                      <i className={styles.held} style={{ left: `${(fund.from / 30) * 100}%`, width: `${((fund.to - fund.from) / 30) * 100}%` }} />
                    </span>
                  )}
                  <span className={styles.figure}><b>Yield</b>{percent(fund.yield)}</span>
                  <span className={styles.figure}><b>Yearly cost</b>{percent(fund.cost)}</span>
                  <span className={styles.figure}><b>{last}</b>{qualities ? formatInstrumentValue(fund.average ?? 0, { kind: 'index' }) : percent(fund.share ?? 0, 0)}</span>
                </div>
              </li>
            ))}
          </ul>
        </ShowAll>
      </div>
    </div>
  )
}
