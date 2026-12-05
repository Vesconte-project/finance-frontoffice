/*
 * What a kept model says each day, and the slots that run it (round-3 Models and PanelToday).
 * No route serves any of it yet: finance-backend has no daily inference
 * (`daily_inference_not_available`) and does not serve a run's test calls
 * (`test_calls_not_served`), and the live slots have no read. `BackendSource` returns the
 * constants below without a request, so production draws every part as "Being built" at its
 * board size. The fixtures fill the same shapes with made-up facts so the design can be seen
 * (founder FV-37: "Podes testar com fatos inventados. Mas na versão que vai para prod se não
 * existem dados para isso então não vais inventar").
 *
 * UNITS: `confidence` is the model's probability (0 to 1); `share` and the outcome parts are
 * PERCENT (0 to 100), drawn as given.
 */

/** One call: the model says in or out for one stock, with how sure it is. */
export type DailyCall = Readonly<{ symbol: string; in: boolean; confidence: number }>

/** The live slots of the viewer's plan: one entry per slot, the model running in it or null. */
export type LiveSlots = Readonly<{ plan: string; slots: readonly (string | null)[] }>

/** A gain-before-loss model's test outcomes: which barrier each test trade met first, in percent. */
export type BarrierOutcomes = Readonly<{ gainFirst: number; neither: number; lossFirst: number }>

export type ModelDaily = Readonly<{
  /** The last day of data the calls use (ISO date). */
  dataTo: string | null
  slots: LiveSlots | null
  /** Each kept model's calls today, by model id. */
  today: Readonly<Record<string, readonly DailyCall[]>> | null
  /** Each gain-before-loss model's outcomes, by model id. */
  outcomes: Readonly<Record<string, BarrierOutcomes>> | null
}>

/** Member 1 of a panel: its calls for the next trading day, and how often it said in on its test days. */
export type PanelPreview = Readonly<{
  /** The day the calls are for (ISO date). */
  asOf: string | null
  calls: readonly DailyCall[] | null
  pastDays: Readonly<{ from: string; to: string; shares: readonly Readonly<{ symbol: string; share: number }>[] }> | null
}>

export const DAILY_NOT_SERVED: ModelDaily = { dataTo: null, slots: null, today: null, outcomes: null }
export const PREVIEW_NOT_SERVED: PanelPreview = { asOf: null, calls: null, pastDays: null }

/** "5 in, of 8": how many of the model's stocks it says in today. */
export function callCount(calls: readonly DailyCall[]): Readonly<{ inCount: number; of: number }> {
  return { inCount: calls.filter((c) => c.in).length, of: calls.length }
}

/** The board's word for an in call, by job: "Gain first", "Beats", "Rises". */
export function inWord(job: string | null): string {
  return job === 'barrier' ? 'Gain first' : job === 'beat' ? 'Beats' : job === 'rise' ? 'Rises' : 'In'
}

/** "0.52": a model's probability, two decimals. */
export const confidenceText = (value: number): string => value.toFixed(2)
