import type { ReactNode } from 'react'
import Link from 'next/link'
import VesconteMark from '@/components/brand/VesconteMark'
import { BRAND_NAME } from '@/components/marketing/site-config'
import chrome from '@/components/stocks/StockTickerChrome.module.css'
import identityStyles from '@/components/stocks/StockTickerIdentity.module.css'
import TickerMobileControls from '@/components/stocks/TickerMobileControls'
import InstrumentTabs from '@/components/instruments/InstrumentTabs'
import { BandChoices } from '@/components/instruments/OfferedChoices'
import { BandDates, BandLine, BandQuote } from '@/components/instruments/BandReading'
import type { InstrumentIdentity } from '@/lib/instruments/view'
import styles from './InstrumentBand.module.css'

/**
 * The band at the top of an instrument page: its name, code, main value with its date,
 * the change over a named period and one identity line, then the tabs. It shares the
 * company band's drawing (StockTickerChrome, StockTickerIdentity) and folds with it: on a
 * phone the name and the identity line leave as the page scrolls, and the line keeps only what
 * the page below does not say (`lineEnd` and `releasedOn` are left out). `mark` stands where
 * the value does, which stays. The band carries no watchlist, export or display currency, which take tickers.
 *
 * An instrument whose level may not be shown says what one that follows it did (`identity.through`).
 *
 * Usage: through `InstrumentFrame`. The page-wide choices are the ones the tab offers
 * (`OfferedChoices`). What the band says under them is `identity.views`.
 */
export default function InstrumentBand({
  identity,
  basePath,
  mark,
  actions,
}: {
  identity: InstrumentIdentity
  basePath: string
  /** What it says in the place of figures (`InstrumentContent.mark`). */
  mark?: ReactNode
  /** At the end of the band, where it is wide: what can be done with the instrument. */
  actions?: ReactNode
}) {
  const { name, code, lineEnd, value, through, follows } = identity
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
                    {code || value || through || follows || mark ? (
                      <span className={identityStyles.quote} data-ticker-quote="">
                        <BandQuote identity={identity} mark={mark} />
                      </span>
                    ) : null}
                    <div className={styles.meta} data-instrument-line="">
                      <p className={styles.words}>
                        <span><BandLine identity={identity} />{lineEnd ? <span className={styles.wide}> · {lineEnd}</span> : null}</span>
                        <BandDates identity={identity} />
                      </p>
                      <BandChoices />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
          {actions ? <div className={styles.actions}>{actions}</div> : null}
          <TickerMobileControls ticker={name} />
        </div>
        <div className={chrome.navigation} data-ticker-navigation="" data-chrome-collision="">
          <InstrumentTabs name={name} basePath={basePath} />
        </div>
      </div>
    </section>
  )
}
