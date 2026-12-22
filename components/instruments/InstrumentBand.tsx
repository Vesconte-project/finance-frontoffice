import type { ReactNode } from 'react'
import Link from 'next/link'
import VesconteMark from '@/components/brand/VesconteMark'
import { BRAND_NAME } from '@/components/marketing/site-config'
import chrome from '@/components/stocks/StockTickerChrome.module.css'
import identityStyles from '@/components/stocks/StockTickerIdentity.module.css'
import TickerMobileControls from '@/components/stocks/TickerMobileControls'
import InstrumentTabs from '@/components/instruments/InstrumentTabs'
import MissingValue from '@/components/ui/MissingValue'
import { changeTone, formatInstrumentChange, formatInstrumentDate, formatInstrumentValue } from '@/lib/instruments/format'
import type { InstrumentIdentity } from '@/lib/instruments/view'
import { cn } from '@/lib/utils'
import styles from './InstrumentBand.module.css'

/**
 * The band at the top of an instrument page: its name, code, main value with its date,
 * the change over a named period and one identity line, then the tabs. It shares the
 * company band's drawing (StockTickerChrome, StockTickerIdentity) and folds with it: on a
 * phone the name and the identity line leave as the page scrolls, and the line keeps only what
 * the page below does not say (`lineEnd` and `releasedOn` are left out). It carries no watchlist,
 * export or display currency, which take tickers.
 *
 * Usage: through `InstrumentFrame`. `control` is one page-wide choice that changes the main
 * value, such as the currency a rate is read against.
 */
export default function InstrumentBand({
  identity,
  basePath,
  control,
}: {
  identity: InstrumentIdentity
  basePath: string
  control?: ReactNode
}) {
  const { name, code, line, lineEnd, value, change } = identity
  const monthly = value ? /^\d{4}-\d{2}$/.test(value.date) : false
  return (
    <section className={chrome.chrome} data-ticker-hero="" data-instrument-band={identity.kind} aria-label={`${name} research`}>
      <div className={chrome.content}>
        <div className={chrome.bar}>
          <div className={chrome.identity}>
            <div className={identityStyles.frame}>
              <div className={identityStyles.identity}>
                <span className={identityStyles.nodeRail} data-selected-ticker-node="">
                  <span className={identityStyles.node} data-selected-ticker-anchor="">
                    <Link prefetch={false} href="/" className={identityStyles.brand} aria-label={`${BRAND_NAME} home`} data-ticker-brand="">
                      <VesconteMark />
                    </Link>
                  </span>
                </span>
                <div className={identityStyles.body} data-arrival-part="identity">
                  <h1 className={identityStyles.name} title={name} data-ticker-name="">{name}</h1>
                  <div className={identityStyles.line}>
                    {code || value ? (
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
                    ) : null}
                    <div className={styles.meta} data-instrument-line="">
                      <p className={styles.words}>
                        <span>{line}{lineEnd ? <span className={styles.wide}> · {lineEnd}</span> : null}</span>
                        {value ? (
                          <span className={styles.dates}>
                            {/* "Nov 2026" already reads as a month; "Close" and "Daily rate" say what the day is. */}
                            <span className={monthly ? styles.wide : undefined}>{value.dateLabel} </span><time dateTime={value.date}>{formatInstrumentDate(value.date)}</time>
                            {value.releasedOn ? <span className={styles.wide}>, released <time dateTime={value.releasedOn}>{formatInstrumentDate(value.releasedOn)}</time></span> : null}
                          </span>
                        ) : null}
                      </p>
                      {control ? <div className={styles.control}>{control}</div> : null}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <TickerMobileControls ticker={name} />
        </div>
        <div className={chrome.navigation} data-ticker-navigation="" data-chrome-collision="">
          <InstrumentTabs kind={identity.kind} name={name} basePath={basePath} without={identity.without} />
        </div>
      </div>
    </section>
  )
}
