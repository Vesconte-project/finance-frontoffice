import OverlayChart from '@/components/charts/OverlayChart'
import type { ForecastErrors } from '@/lib/instruments/commodity'
import { formatInstrumentValue } from '@/lib/instruments/format'
import type { InstrumentUnit } from '@/lib/instruments/view'
import styles from './Market.module.css'

/**
 * How far forecasts of a yearly figure were from what it came to: a line for each finished year,
 * zero where the forecast was right. A year without a final figure stands above as a number.
 *
 * Usage: `<ForecastMisses ariaLabel="Forecasts of use" data={editions.world} unit={amount} startLabel="first forecast" />`
 */
export default function ForecastMisses({ data, unit, startLabel, ariaLabel }: { data: ForecastErrors; unit: InstrumentUnit; startLabel: string; ariaLabel: string }) {
  return (
    <div className={styles.misses}>
      <dl className={styles.open}>
        {data.open.map((year) => (
          <div key={year.key}>
            <dt>{year.label}, forecast now</dt>
            <dd>{formatInstrumentValue(year.now, unit)} <small>{`first ${formatInstrumentValue(year.first, unit)}`}</small></dd>
          </div>
        ))}
      </dl>
      <OverlayChart ariaLabel={`${ariaLabel}: forecast less final figure`} unit={unit} stepName="month" startLabel={startLabel} chosen={data.past.at(-1)?.key} lines={data.past} />
    </div>
  )
}
