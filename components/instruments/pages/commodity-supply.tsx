'use client'

import { Fragment, Suspense, use, type ReactNode } from 'react'
import Columns from '@/components/charts/Columns'
import CurveChart from '@/components/charts/CurveChart'
import PlaceMap from '@/components/charts/PlaceMap'
import InPlaceOf from '@/components/instruments/InPlaceOf'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import RankedBars from '@/components/instruments/RankedBars'
import credit from '@/components/instruments/SourceLines.module.css'
import MissingValue from '@/components/ui/MissingValue'
import { amountUnit, balanceOf, eachIs, metaOf, newest, placesOf, producerRows, stocksOf, tradeRows, withoutName, yearName, yearWords, type Supply } from '@/lib/instruments/commodity-supply'
import { formatInstrumentDate, formatInstrumentValue, formatSignedInstrumentValue } from '@/lib/instruments/format'
import type { RankedRow } from '@/lib/instruments/view'
import styles from './CommoditySupply.module.css'

/** What the world makes, uses, stores and trades of a commodity. Every word is in `lib/instruments/commodity-supply.ts`; one crop year stands on every block. */

const PERCENT = { kind: 'percent' } as const
const NO_COUNTRIES = 'No figures by country'
type At = { name: string; supply: Supply }

/** Figures over a chart, each with its name. */
function Readings({ items }: { items: readonly { key: string; label: string; value: string | null; missing?: string; beside?: string }[] }) {
  return (
    <dl className={styles.readings}>
      {items.map(({ key, label, value, missing = 'Not known', beside }) => (
        <div key={key}><dt>{label}</dt><dd>{value === null ? <MissingValue variant="label" reason={missing} /> : <strong>{value}</strong>}{beside ? <span>{beside}</span> : null}</dd></div>
      ))}
    </dl>
  )
}

/** Stocks as a part of a year's use, beside the usual part: how long they would last, whatever the size of the crop. */
export function StocksBlock({ name, supply }: At) {
  const { stats, columns, note } = stocksOf(supply), other = withoutName(supply)
  return (
    <InstrumentPanel title="Stocks at year end" meta={`Part of a year’s use, ${yearName(supply).toLowerCase()} ${yearWords(newest(supply))}`} note={note || undefined}>
      <div className={styles.stack}>
        <Readings items={stats.map(({ key, label, value, missing, usual }) => ({ key, label, missing, value: value === null ? null : formatInstrumentValue(value, PERCENT), ...(usual ? { beside: `usual ${formatInstrumentValue(usual.stocksOfUse, PERCENT)}` } : {}) }))} />
        {columns.some(({ values, line }) => values[0] !== null || typeof line === 'number')
          ? <Columns ariaLabel={`${name}, stocks as a part of a year’s use`} itemName={yearName(supply)} unit={PERCENT} series={['World']} items={columns} {...(other ? { lineLabel: other } : {})} {...(supply.usual ? { reference: { value: supply.usual.stocksOfUse, label: 'World, usual' } } : {})} history written="never" height="15rem" />
          : null}
      </div>
    </InstrumentPanel>
  )
}

export function ProducersBlock({ name, supply }: At) {
  const { countries } = supply, { places, note } = countries ? placesOf(countries.producers) : { places: [], note: null }
  const said = [eachIs(supply), note].filter(Boolean).join(' ')
  return (
    <InstrumentPanel meta={countries ? `Share of world output, ${yearName(supply).toLowerCase()} ${yearWords(newest(supply))}` : undefined} note={said || undefined}>
      {countries?.producers.areas.length ? (
        <div className={styles.places}>
          <PlaceMap ariaLabel={`${name} output by country, on a map`} unit={{ kind: 'index', decimals: supply.unit.digits, after: ` ${supply.unit.name}` }} valueLabel="Output" places={places} />
          <RankedBars ariaLabel={`Countries that produce the most ${name}`} unit={PERCENT} rows={producerRows(supply, countries.producers)} />
        </div>
      ) : <MissingValue variant="label" subject="Producing countries" reason={NO_COUNTRIES} />}
    </InstrumentPanel>
  )
}

/** Two plain lines. What is between them is no surplus and no shortage, so the change in stocks is a figure of its own. */
export function BalanceBlock({ name, supply }: At) {
  const { terms, lines, changes } = balanceOf(supply), unit = amountUnit(supply), now = newest(supply), open = supply.world.some(({ state }) => state !== 'past')
  const write = (value: number | null) => (value === null ? null : formatInstrumentValue(value, unit))
  return (
    <InstrumentPanel meta={metaOf(supply)} note={`${open ? 'Dashed lines and hollow columns are estimates and projections. ' : ''}The change is stocks at the end less stocks at the start. It can differ from produced less used.`}>
      <div className={styles.stack}>
        <Readings items={[{ key: 'output', label: 'Produced', value: write(now.output) }, { key: 'use', label: 'Used', value: write(now.use) }]} />
        <CurveChart ariaLabel={`${name} produced and used by the world`} axisLabel={yearName(supply)} unit={unit} terms={terms} lines={lines} missing="Not known" />
        <section className={styles.apart} aria-label="Change in stocks">
          <h3>Change in stocks</h3>
          <Readings items={[{ key: 'change', label: `In ${now.label}`, value: now.stocksChange === null ? null : formatSignedInstrumentValue(now.stocksChange, unit) }]} />
          {changes.some(({ values }) => values[0] !== null) ? <Columns ariaLabel={`${name}, change in stocks`} itemName={yearName(supply)} unit={unit} series={['Change in stocks']} items={changes} signed history written="never" height="10rem" /> : null}
        </section>
      </div>
    </InstrumentPanel>
  )
}

/* ---------- Net exports, on the tab of the economy ---------- */

/** What there is of its supply: here, or on its way. */
type Trade = { supply: Supply | null } | Promise<{ supply: Supply | null }>
const useTrade = (trade: Trade) => ('then' in trade ? use(trade) : trade).supply

const Bars = ({ name, rows, unit }: { name: string; rows: readonly RankedRow[]; unit: ReturnType<typeof amountUnit> }) => (
  <RankedBars ariaLabel={`Net exports of ${name} by country`} unit={unit} signed="neutral" bothEnds ends={['Imports more', 'Exports more']} rows={rows} />
)
function Traders({ name, supply }: At) {
  const each = eachIs(supply), { countries } = supply
  return (
    <InstrumentPanel meta={countries ? metaOf(supply) : undefined} note={countries ? `Exports less imports. World trade is all that the world exports.${each ? ` ${each}` : ''}` : undefined}>
      {countries?.netExports.areas.length ? <Bars name={name} rows={tradeRows(countries.netExports)} unit={amountUnit(supply)} /> : <MissingValue variant="label" subject="Net exports by country" reason={NO_COUNTRIES} />}
    </InstrumentPanel>
  )
}
/** Rows that are nobody's, for the room they take: what stands under them must not move. */
const ROWS: readonly RankedRow[] = [...[4, 3, 2, 1, -1, -2, -3, -4].map((value) => ({ key: `${value}`, name: 'Country', value, basis: '10.0% of world trade' })), { key: 'rest', name: 'Rest of the world', value: -1, basis: '10.0% of world trade', rest: true }]
const Room = () => <InstrumentPanel meta="Million tonnes, crop year 2000/01, projection" note="Exports less imports. World trade is all that the world exports. Each is a bale of 480 lb, 217.7 kg."><Bars name="nothing" rows={ROWS} unit={{ kind: 'index', decimals: 1 }} /></InstrumentPanel>

function Late({ name, trade, waiting }: { name: string; trade: Trade; waiting: ReactNode }) {
  const supply = useTrade(trade)
  return supply ? <Traders name={name} supply={supply} /> : waiting
}
/** Who sells more than it buys. Late, it keeps the room of a full list, whatever comes. */
export function NetExportsBlock({ name, trade, waiting }: { name: string; trade: Trade; waiting: ReactNode }) {
  const block = <Late name={name} trade={trade} waiting={waiting} />
  return 'then' in trade ? <InPlaceOf place={<Room />}><Suspense fallback={<InstrumentPanel state="loading" />}>{block}</Suspense></InPlaceOf> : block
}

/* ---------- Who published the figures ---------- */

/** `of` names the block where others of the tab have a source of their own. */
function Credit({ supply: { credit: { words, links, changedOn } }, ours, of }: { supply: Supply; ours: string; of?: string }) {
  return (
    <p className={credit.source}>
      <span>{of ? `${of} · ` : null}{words}</span>
      <span>{ours}: our calculation.{changedOn ? ` Last change in these figures read on ${formatInstrumentDate(changedOn)}.` : ''}</span>
      {links.length ? <span>{links.map(({ label, href }, at) => <Fragment key={href}>{at ? ' · ' : null}<a href={href} target="_blank" rel="noreferrer">{label}</a></Fragment>)}</span> : null}
    </p>
  )
}
export const SupplyCredit = ({ supply }: { supply: Supply }) => <Credit supply={supply} ours="Shares, the rest of the world and stocks as % of use" />
function LateCredit({ trade }: { trade: Trade }) {
  const supply = useTrade(trade)
  return supply?.countries ? <Credit supply={supply} of="Net exports by country" ours="Net exports, shares and the rest of the world" /> : null
}
export const TradeCredit = ({ trade }: { trade: Trade }) => <Suspense><LateCredit trade={trade} /></Suspense>
