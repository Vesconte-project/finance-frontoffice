import { hitRule } from './composer-board'
import type { OutcomeKey, ParamValue, TimeToOutcome, WinsLosses } from './contract'

/*
 * What the two blocks of a "Gain before loss" run say (ENG-1061): which came first after each
 * test day, and after how many trading days. Every number is a served count, share or median;
 * nothing is worked out here but the wording.
 */

/** The three answers, in the order they are drawn, with the word and the colour of each on every page. */
export const OUTCOMES: readonly Readonly<{ key: OutcomeKey; name: string; fill: string }>[] = [
  { key: 'gainFirst', name: 'Gain first', fill: 'var(--up)' },
  { key: 'neither', name: 'Neither', fill: 'var(--text-small)' },
  { key: 'lossFirst', name: 'Loss first', fill: 'var(--down)' },
]

const whole = (n: number): string => n.toLocaleString('en-US')
const times = (n: number): string => `${whole(n)} ${n === 1 ? 'time' : 'times'}`
const tradingDays = (n: number): string => `${whole(n)} trading ${n === 1 ? 'day' : 'days'}`

/** A share from 0 to 1 as a percent; one that is there but rounds to nothing says so. */
export function outcomeShare(share: number): string {
  const text = (share * 100).toFixed(1)
  return share > 0 && text === '0.0' ? '<0.1%' : `${text}%`
}

export type WinsLossesView = Readonly<{
  headline: string
  parts: readonly Readonly<{ key: OutcomeKey; name: string; fill: string; share: string; rows: string; width: number }>[]
  /** What the gain and the loss were, when the run's settings say it. */
  rule: string | null
  /** The rows without an answer. */
  waiting: string | null
}>

const setting = (values: Readonly<Record<string, ParamValue>> | null | undefined, id: string): number | null => {
  const value = values?.[id]
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

export function winsLossesView(block: WinsLosses, values: Readonly<Record<string, ParamValue>> | null | undefined): WinsLossesView {
  const rule = hitRule('barrier', null, setting(values, 'gain'), setting(values, 'loss')), horizon = setting(values, 'horizon')
  const waiting = block.rowsWithoutOutcome
  return {
    headline: `The gain came first ${outcomeShare(block.gainFirst.share)} of the time`,
    parts: OUTCOMES.map((o) => ({ ...o, share: outcomeShare(block[o.key].share), rows: times(block[o.key].rows), width: block[o.key].share * 100 })),
    rule: rule === null || horizon === null ? null : `${rule}, within ${tradingDays(horizon)}, at closing prices.`,
    waiting: waiting === 0 ? null : `${whole(waiting)} more ${waiting === 1 ? 'is' : 'are'} not counted: ${waiting === 1 ? 'its' : 'their'} days are not over yet, or a price is missing.`,
  }
}

export type TimeToOutcomeView = Readonly<{
  headline: string
  /** One row for each part of the days given, soonest first; none when no price reached either. */
  rows: readonly Readonly<{ key: string; name: string; gain: number; loss: number }>[]
  /** What became of those that reached neither, which are not drawn. */
  rest: string | null
}>

export function timeToOutcomeView(block: TimeToOutcome): TimeToOutcomeView {
  const gain = block.gainFirst.medianSessions, loss = block.lossFirst.medianSessions
  const given = tradingDays(block.horizonSessions)
  const headline = gain !== null && loss !== null
    ? `Half of the gains came within ${tradingDays(gain)}, half of the losses within ${whole(loss)}`
    : gain !== null
      ? `Half of the gains came within ${tradingDays(gain)}, and no loss came first`
      : loss !== null
        ? `Half of the losses came within ${tradingDays(loss)}, and no gain came first`
        : `No price reached the gain or the loss within ${given}`
  const reached = gain !== null || loss !== null
  const rows = block.bins
    .map((bin) => ({
      key: String(bin.fromSessions),
      name: bin.toSessions === null ? `${bin.fromSessions}+` : bin.toSessions === bin.fromSessions ? String(bin.fromSessions) : `${bin.fromSessions}–${bin.toSessions}`,
      gain: bin.gainFirst,
      loss: bin.lossFirst,
      open: bin.toSessions === null,
    }))
    // Past the days given there is a row only for a gain or a loss that came that late.
    .filter((row) => reached && (!row.open || row.gain + row.loss > 0))
    .map(({ key, name, gain: up, loss: down }) => ({ key, name, gain: up, loss: down }))
  const neither = block.neither.rows
  return { headline, rows, rest: !reached || neither === 0 ? null : `Not drawn: ${times(neither)} it reached neither within ${given}.` }
}
