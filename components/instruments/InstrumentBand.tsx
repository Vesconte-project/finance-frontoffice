import Link from 'next/link'
import VesconteMark from '@/components/brand/VesconteMark'
import { BRAND_NAME } from '@/components/marketing/site-config'
import chrome from '@/components/stocks/StockTickerChrome.module.css'
import identityStyles from '@/components/stocks/StockTickerIdentity.module.css'
import TickerMobileControls from '@/components/stocks/TickerMobileControls'
import ExampleMark from '@/components/instruments/ExampleMark'
import InstrumentTabs from '@/components/instruments/InstrumentTabs'
import { BandChoices } from '@/components/instruments/OfferedChoices'
import { BandDates, BandQuote } from '@/components/instruments/BandReading'
import type { InstrumentTab } from '@/lib/instruments/kinds'
import type { InstrumentIdentity } from '@/lib/instruments/view'
import styles from './InstrumentBand.module.css'

/**
 * The band at the top of an instrument page: its name, code, main value with its date,
 * the change over a named period and one identity line, then the tabs. It shares the
 * company band's drawing (StockTickerChrome, StockTickerIdentity) and folds with it: on a
 * phone the name and the identity line leave as the page scrolls, and the line keeps only what
 * the page below does not say (`lineEnd` and `releasedOn` are left out). `ExampleMark` stands with
 * the value, which stays. The band carries no watchlist, export or display currency, which take tickers.
 *
 * An instrument whose level may not be shown says what one that follows it did (`identity.through`).
 *
 * Usage: through `InstrumentFrame`. The page-wide choices are the ones the tab offers
 * (`OfferedChoices`). What the band says under them is `identity.views`.
 */
export default function InstrumentBand({
  identity,
  tabs,
  basePath,
  example = false,
}: {
  identity: InstrumentIdentity
  tabs: readonly InstrumentTab[]
  basePath: string
  example?: boolean
}) {
  const { name, code, line, lineEnd, value, through } = identity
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
                    {code || value || through || example ? (
                      <span className={identityStyles.quote} data-ticker-quote="">
                        <BandQuote identity={identity} mark={example ? <ExampleMark /> : null} />
                      </span>
                    ) : null}
                    <div className={styles.meta} data-instrument-line="">
                      <p className={styles.words}>
                        <span>{line}{lineEnd ? <span className={styles.wide}> · {lineEnd}</span> : null}</span>
                        <BandDates identity={identity} />
                      </p>
                      <BandChoices />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <TickerMobileControls ticker={name} />
        </div>
        <div className={chrome.navigation} data-ticker-navigation="" data-chrome-collision="">
          <InstrumentTabs tabs={tabs} name={name} basePath={basePath} />
        </div>
      </div>
    </section>
  )
}
