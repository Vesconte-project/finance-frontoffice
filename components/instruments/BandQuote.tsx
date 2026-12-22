import identityStyles from '@/components/stocks/StockTickerIdentity.module.css'
import MissingValue from '@/components/ui/MissingValue'
import { changeTone, formatInstrumentChange, formatInstrumentValue } from '@/lib/instruments/format'
import type { InstrumentIdentity } from '@/lib/instruments/view'
import { cn } from '@/lib/utils'
import styles from './InstrumentBand.module.css'

/** The band's code, value and change. Usage: through `InstrumentBand`. */
export default function BandQuote({ identity: { name, code, value, change } }: { identity: Pick<InstrumentIdentity, 'name' | 'code' | 'value' | 'change'> }) {
  if (!code && !value) return null
  return (
    <span className={identityStyles.quote} data-ticker-quote="">
      <span className={cn(identityStyles.quoteLead, styles.quoteLead)}>
        {code ? <span className={identityStyles.tickerBadge}>{code}</span> : null}
        {value ? (
          <span className={styles.value}>
            {value.lead ? <span className={styles.lead}>{value.lead}</span> : null}
            {value.value === null
              ? <MissingValue variant="label" subject={name} reason={value.missing ?? 'Not known'} />
              : <strong className={identityStyles.price} data-instrument-value="">{formatInstrumentValue(value.value, value.unit)}</strong>}
          </span>
        ) : null}
      </span>
      {change ? (
        <span className={cn(identityStyles.delta, styles.change)} data-tone={changeTone(change.value, change.tone)}>
          {formatInstrumentChange(change)} <span className={styles.period}>{change.period}</span>
        </span>
      ) : null}
    </span>
  )
}
