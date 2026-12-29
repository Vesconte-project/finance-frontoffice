'use client'

import type { ReactNode } from 'react'
import HeatStrip from '@/components/charts/HeatStrip'
import OverlayChart from '@/components/charts/OverlayChart'
import { ChoiceControl } from '@/components/instruments/Choice'
import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import { FUNDAMENTALS_MEASURES } from '@/components/stocks/fundamentals/measures'
import { useAddressChoice } from '@/hooks/useAddressChoice'
import type { ByChoice } from '@/lib/instruments/bonds'
import type { HeatColumn, HeatRow, OverlayLine } from '@/lib/instruments/charts-time'
import { moneyWords } from '@/lib/instruments/money-words'
import type { Turn, WorldShares } from '@/lib/instruments/rates'
import styles from './Blocks.module.css'

/** What a panel says in place of a chart it has nothing for. */
export const None = ({ children }: { children: ReactNode }) => <p className={styles.none}>{children}</p>

/** The blocks of a central bank's Overview, for its real page and for the drawn one. Each stands in the place its page gives it. */

const MOVES = { kind: 'states', states: [{ key: 'raise', label: 'Raised', mark: 'up' }, { key: 'hold', label: 'Held', mark: 'flat' }, { key: 'cut', label: 'Cut', mark: 'down' }] } as const
/** Banks the list opens with on a wide screen. */
const FIRST = 15

export function BankMoves({ months, banks, actions }: { months: readonly HeatColumn[]; banks: readonly HeatRow[]; actions?: ReactNode }) {
  return (
    <InstrumentPanel title="Rate moves by bank" meta="Larger moves stronger" measure={FUNDAMENTALS_MEASURES.dividends} actions={actions}>
      <HeatStrip ariaLabel="Rate moves by bank" columns={months} rows={banks} scale={MOVES} endLabel="Latest rate" wide={FIRST} />
    </InstrumentPanel>
  )
}

const WORD: Record<Turn, string> = { cuts: 'cut', rises: 'rise' }
const TURNS = [{ key: 'cuts', label: 'Cuts' }, { key: 'rises', label: 'Rises' }] as const
/** Rounds of cuts and of rises. At least one of the two has some. */
export type Cycles = { lines: Readonly<Record<Turn, readonly OverlayLine[]>>; /** The side it opens on, which has some. */ opens: Turn; /** How many there were, where `lines` has only the newest. */ rounds?: Readonly<Record<Turn, number>>; /** What the rate of a round is, by its key, where its name says less. */ notes?: ByChoice<string> }
/** Which side the reader looks at, and the round lit among them. Both charts of the chapter hold the same. */
export function useCycle({ lines, opens }: Cycles) {
  const kinds = TURNS.filter(({ key }) => lines[key].length), [turn, setTurn] = useAddressChoice<Turn>('turn', kinds.map(({ key }) => key), opens)
  const newest = lines[turn][lines[turn].length - 1].key, [lit, setLit] = useAddressChoice('cycle', lines[turn].map(({ key }) => key), newest)
  return { kinds, turn, setTurn, lit, setLit, what: WORD[turn] }
}

export function CycleChoice({ cycles }: { cycles: Cycles }) {
  const { kinds, turn, setTurn, lit, setLit } = useCycle(cycles)
  return (
    <>
      <ChoiceControl listed label="Cycle" options={[...cycles.lines[turn]].reverse().map(({ key, label }) => ({ key, label }))} value={lit} onChange={setLit} />
      <ChoiceControl label="Turn" options={kinds} value={turn} onChange={setTurn} />
    </>
  )
}

/** What the policy rate did after each first cut or rise. */
export function RateCycles({ cycles }: { cycles: Cycles }) {
  const { turn, lit, setLit, what } = useCycle(cycles), drawn = cycles.lines[turn].length, all = cycles.rounds?.[turn] ?? drawn, note = cycles.notes?.[lit]
  return (
    <InstrumentPanel title="Policy rate" meta={`Points since before the first ${what}`} note={all > drawn ? <>The newest {drawn} of {all} {turn === 'cuts' ? 'rounds of cuts' : 'rounds of rises'}.{note ? <> {note}</> : null}</> : note}>
      <OverlayChart ariaLabel={`Policy rate after the first ${what}`} unit={{ kind: 'points' }} stepName="month" startLabel={`first ${what}`} lines={cycles.lines[turn]} chosen={lit} onChoose={(key) => { if (key) setLit(key) }} />
    </InstrumentPanel>
  )
}

/** What world shares did over the same months. What came after a move is not what it did, and the panel says no more than the dates do. */
export function CycleShares({ cycles, shares: { name, currency, basis, lines } }: { cycles: Cycles; shares: WorldShares }) {
  const { turn, lit, setLit, what } = useCycle(cycles), drawn = lines[turn], none = drawn.some(({ key }) => key === lit) ? null : cycles.lines[turn].find(({ key }) => key === lit)!.label
  return (
    <InstrumentPanel title="World shares" meta={`Change since before the first ${what}, in ${moneyWords(currency)}`} note={drawn.length ? `${name}${basis ? `, ${basis}` : ''}. It shows when shares moved, not why.${none ? ` None for the round of ${none}.` : ''}` : undefined}>
      {drawn.length
        ? <OverlayChart ariaLabel={`World shares after the first ${what}`} unit={{ kind: 'percent' }} stepName="month" startLabel={`first ${what}`} lines={drawn} chosen={lit} onChoose={(key) => { if (key) setLit(key) }} />
        : <None>No figures of world shares for these rounds.</None>}
    </InstrumentPanel>
  )
}
