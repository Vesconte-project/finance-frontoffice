import type { CSSProperties } from 'react'
import Link from 'next/link'
import shades from '@/components/charts/PartShades.module.css'
import ShowAll from '@/components/instruments/ShowAll'
import type { ProducerRegion } from '@/lib/instruments/commodity'
import { formatInstrumentValue } from '@/lib/instruments/format'
import { orderedShades } from '@/lib/instruments/parts'
import { lateRows } from '@/lib/instruments/rows'
import type { InstrumentUnit } from '@/lib/instruments/view'
import styles from './Market.module.css'

/**
 * Countries gathered by region: a bar a region on one scale, cut into its countries, each named
 * under it with its own share and its page. A phone opens on two regions.
 *
 * Usage: `<RegionBars ariaLabel="Output by region" unit={{ kind: 'percent' }} regions={regions} />`
 */
export default function RegionBars({ regions, unit, ariaLabel }: { regions: readonly ProducerRegion[]; unit: InstrumentUnit; ariaLabel: string }) {
  const most = Math.max(...regions.map((region) => region.value))
  const late = lateRows(regions.length, { first: 2 })
  return (
    <ShowAll late={late}>
      <ol className={styles.regions} aria-label={ariaLabel}>
        {regions.map((region, index) => {
          const looks = orderedShades(Math.max(2, region.countries.length)).reverse()
          return (
            <li key={region.key} data-late={late[index]}>
              <p className={styles.regionHead}><strong>{region.name}</strong> <span>{formatInstrumentValue(region.value, unit)}</span></p>
              <div className={styles.regionBar} style={{ '--size': `${(region.value / most) * 100}%` } as CSSProperties} aria-hidden="true">
                {region.countries.map((country, order) => <i key={country.key} className={shades.shade} data-shade={looks[order]} style={{ flexGrow: country.value }} />)}
              </div>
              <ul className={styles.countries}>
                {region.countries.map((country, order) => {
                  const body = <><i className={`${shades.shade} ${shades.swatch}`} data-shade={looks[order]} aria-hidden="true" /><span>{country.name}</span> <b>{formatInstrumentValue(country.value, unit)}</b></>
                  return <li key={country.key}>{country.href ? <Link prefetch={false} href={country.href}>{body}</Link> : <span className={styles.country}>{body}</span>}</li>
                })}
              </ul>
            </li>
          )
        })}
      </ol>
    </ShowAll>
  )
}
