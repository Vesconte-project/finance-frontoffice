'use client'

import type { FundFigure } from '@/components/instruments/FundRows'
import MiniLine from '@/components/instruments/MiniLine'
import MissingValue from '@/components/ui/MissingValue'
import { changeTone, formatInstrumentChange, formatInstrumentDate, formatInstrumentValue } from '@/lib/instruments/format'
import { whyNoMoney, type HeldFund } from '@/lib/instruments/held-funds'
import styles from './FundCells.module.css'

/** The figures that the rows of every fund have, whatever it holds. Each says in its own place that it is missing. */

const COST = { kind: 'percent', decimals: 2 } as const

export const costFigure: FundFigure<HeldFund> = { label: 'Yearly cost', cell: ({ cost, name }) => (cost
  ? <span className={styles.two}><span>{formatInstrumentValue(cost.value, COST)}</span>{cost.waived ? <small>after waiver</small> : null}</span>
  : <MissingValue subject={`Yearly cost of ${name}`} reason="Not known" detail="No prospectus on file says it." />) }

/** `dated`: with its own day under it. */
export const sizeFigure = ({ dated = false, width }: { dated?: boolean; width?: string } = {}): FundFigure<HeldFund> => ({ label: 'Size', width, cell: ({ size, without, name }) => {
  if (!size) return <MissingValue subject={`Size of ${name}`} reason="Not known" detail={without.size && whyNoMoney(without.size)} />
  const written = formatInstrumentValue(size.value, { kind: 'money-compact', currency: size.currency })
  return dated ? <span className={styles.two}><span>{written}</span><small>{formatInstrumentDate(size.date)}</small></span> : written
} })

/** `domain`: the one scale of the lines of all of them. */
export const yearFigure = (domain: readonly [number, number] | undefined): FundFigure<HeldFund> => ({ label: '1 year, with payouts', width: '9.5rem', cell: ({ change, line, without, name }) => {
  if (!change) return <MissingValue subject={`1 year of ${name}`} reason="Not known" detail={without.change ? whyNoMoney(without.change) : 'Its prices do not cover the whole year.'} />
  const written = formatInstrumentChange(change)
  return <span className={styles.year}>{line ? <MiniLine values={line} domain={domain} /> : null}<strong data-tone={changeTone(written, change.tone)}>{written}</strong></span>
} })
