'use client'

import Answered from '@/components/instruments/Answered'
import LinkFigures from '@/components/instruments/LinkFigures'
import RankedBars from '@/components/instruments/RankedBars'
import SwitchPanel from '@/components/instruments/SwitchPanel'
import type { ReactNode } from 'react'
import styles from './Market.module.css'
import type { Answer } from '@/lib/instruments/answer'
import { formatInstrumentDate } from '@/lib/instruments/format'
import { EARLY } from '@/lib/instruments/indicator'
import { doubtWords, LINK, SCALE } from '@/lib/instruments/links'
import type { BlockAt, CommodityBeside } from '@/lib/instruments/markets'
import { type Placed, Apart, APART } from '@/components/instruments/blocks/commodity-apart'

const YEARS = { '5Y': '5 years', '10Y': '10 years' } as const
/** Every currency that was compared with the price, the closest first, with its range and its luck. Neither is said to move the other. */
export function CurrenciesBlock({ name, page, currencies, line, waiting }: Omit<BlockAt, 'first'> & Placed & { currencies: Promise<Answer<CommodityBeside['currencies']>>; waiting: ReactNode }) {
  const title = 'Currencies and the price', room = line?.month?.front ? APART : 'var(--currencies-room)'
  return (
    <Answered answer={currencies} name={title} ticker={name} page={page} limit="instrument" minHeight={room} around={(inside) => <div className={styles.currenciesRoom}>{inside}</div>}>
      {(data) => (data && 'missing' in data ? <Apart from="currencies" room={room} within={styles.currenciesRoom} /> : data ? (
        <div className={`${styles.currenciesRoom} ${styles.currenciesHeld}`}>
          <SwitchPanel
            metas={Object.fromEntries(data.windows.map(({ key, to, early, compared }) => [key, `${compared} currencies compared, each in US dollars, by month, to ${formatInstrumentDate(to)}${early ? `, ${EARLY.toLowerCase()}` : ''}. ${data.title}`]))}
            choices={[{ key: 'years', label: 'Period', defaultValue: data.windows[data.windows.length - 1].key, options: data.windows.map(({ key }) => ({ key, label: YEARS[key] })) }]}
            views={Object.fromEntries(data.windows.map(({ key, currencies: held }) => [key, (
              <div key={key} className={styles.said}>
                <p>{SCALE}</p>
                <RankedBars ariaLabel={`Correlation of currencies with ${name}`} unit={LINK} signed="neutral" max={1} wide={8} rows={held.map(({ id, name: label, href, link }) => ({ key: id, name: label, href, value: link?.value ?? null, missing: 'Did not move', under: link ? doubtWords(link) : undefined }))} />
                <LinkFigures caption={`Links of currencies with ${name}, ${YEARS[key]}`} each="Months" rows={held.flatMap(({ id, name: label, link }) => (link ? [{ key: id, name: label, link }] : []))} />
              </div>
            )]))}
          />
        </div>
      ) : waiting)}
    </Answered>
  )
}
