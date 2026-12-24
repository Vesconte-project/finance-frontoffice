'use client'

import { useState } from 'react'
import MeasureDots from '@/components/charts/MeasureDots'
import SeriesChart from '@/components/charts/SeriesChart'
import { ChoiceRow } from '@/components/instruments/Choice'
import styles from '@/components/instruments/Choice.module.css'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import PanelPair from '@/components/instruments/PanelPair'
import FilterChip from '@/components/ui/FilterChip'
import Input from '@/components/ui/Input'
import { formatInstrumentDate, formatInstrumentValue } from '@/lib/instruments/format'
import type { FundCost, SizedFund } from '@/lib/instruments/fund'

/** Funds beside this one at a time. */
const MOST = 6
/** Names a search offers at a time. */
const FOUND = 6

/** What the figures count, and what of them can end. */
function noteOf(measures: FundCost['measures'], funds: readonly SizedFund[]) {
  const days = funds.flatMap((fund) => fund.sized ?? []).sort(), waived = !measures.some((measure) => measure.key === 'cost') ? [] : funds.flatMap((fund) => (fund.waived ? fund.code : [])), [first, last] = [days[0], days.at(-1)!]
  return [
    first ? `Size is the net assets of every share class, ${first === last ? 'as of' : 'on each fund’s date:'} ${formatInstrumentDate(first)}${first === last ? '' : ` to ${formatInstrumentDate(last)}`}. ` : null,
    !waived.length ? null : waived.length > 1 ? `The costs of ${new Intl.ListFormat('en').format(waived)} are after fee waivers that can end.` : `The cost of ${waived[0]} is after a fee waiver that can end.`,
  ]
}

/**
 * What the fund costs a year and its size, beside the funds that hold much the same. A press takes one
 * out or puts it back; any other is found by name. Its own cost through the years stands beside, when it changed.
 */
export default function CostAndSize({ name, measures, own, others, alike, history }: FundCost) {
  const [keys, setKeys] = useState<readonly string[]>(alike.slice(0, MOST))
  /** Those with a name in the row at rest: one put in stays there, so that it can be taken out again. */
  const [kept, setKept] = useState(keys)
  const [term, setTerm] = useState('')
  const words = term.trim().toLowerCase().split(/\s+/)
  // Another currency has other funds: one that is not in its answer is not drawn.
  const named = (some: readonly string[]) => some.flatMap((key) => others.find((item) => item.key === key) ?? [])
  const found = term.trim() ? others.filter((item) => words.every((word) => `${item.code} ${item.name}`.toLowerCase().includes(word))) : null
  const toggle = (key: string) => {
    // Past the most the last gives way: the least like it, and of those put in, the first.
    setKeys((now) => (now.includes(key) ? now.filter((item) => item !== key) : [key, ...now].slice(0, MOST)))
    setKept((now) => (now.includes(key) ? now : [...now, key]))
  }
  const shown = named(kept.filter((key) => keys.includes(key)))
  // A cost is cheap or dear among all of them, whichever stand here. Sizes are too far apart for that: the largest drawn ends the line, or the largest of all beside a fund alone.
  const scales = measures.map((measure, index) => ({ ...measure, from: 0, to: Math.max(...[own, ...(measure.key === 'cost' || !shown.length ? others : shown)].map((item) => item.values[index] ?? 0)) || 1 }))
  const costs = others.length ? scales.find((scale) => scale.key === 'cost') : undefined
  const beside = (
    <InstrumentPanel note={<>{costs ? `The cost line ends at ${formatInstrumentValue(costs.to, costs.unit)}, the highest you can compare. ` : null}{noteOf(measures, [own, ...shown])}</>}>
      <div className={styles.root}>
        {others.length ? (
          <ChoiceRow>
            <Input type="search" className="h-10 w-64 max-md:h-11 max-md:w-full" placeholder="Compare with a fund" aria-label="Compare with a fund" value={term} onChange={(event) => setTerm(event.target.value)} autoComplete="off" />
            {(found?.slice(0, FOUND) ?? named(kept)).map((item) => (
              <FilterChip key={item.key} label={item.code} title={item.name} trailing={found ? <span className="min-w-0 truncate">{item.name}</span> : undefined} active={keys.includes(item.key)} onClick={() => toggle(item.key)} analyticsId="fund_cost" />
            ))}
            <span className="text-caption text-content-muted" role="status">{!found ? null : !found.length ? 'No fund with a known cost or size matches.' : found.length > FOUND ? `${FOUND} of ${found.length}` : null}</span>
          </ChoiceRow>
        ) : null}
        <MeasureDots ariaLabel={name} measures={scales} own={own} others={shown} />
      </div>
    </InstrumentPanel>
  )
  if (!history) return beside
  return (
    <PanelPair inside wide="first">
      {beside}
      <InstrumentPanel title={`Yearly cost of ${own.code}`}>
        <SeriesChart ariaLabel={`Yearly cost of ${own.code}`} headline="none" unit={measures[0].unit} series={[history]} domain={[0, 0]} height="9rem" />
      </InstrumentPanel>
    </PanelPair>
  )
}
