import { requestGate } from './composer-steps'
import { CHOSEN_KINDS, type UniverseKind, type UniverseRule } from './read-models'
import type { UniverseResolution } from './universes'

/*
 * Composer2 "Prices on file" for stocks picked by hand (ENG-827). finance-backend
 * `POST /v1/model-lab/universes/resolve` takes `one` and `list` with the chosen `tickers` and
 * answers `resolved.price_spans` and `resolved.dataset` (docs/model-lab-api.md, "Resolver um
 * universo"). The list is asked once the reader stops changing it; the answer only feeds the
 * chart and the "Prices to" stamp: the stocks stay the reader's own. Kept out of the component so
 * every step has a test (`tests/model-lab-chosen-spans.test.ts`).
 */

type Resolved = Extract<UniverseResolution, { outcome: 'resolved' }>
/** The platform answered without a list: the hand-picked kind is not available, with its served reason (ENG-974). */
export type ChosenUnavailable = Extract<UniverseResolution, { outcome: 'unavailable' }>
type Timers = Readonly<{ set(run: () => void, ms: number): unknown; clear(handle: unknown): void }>
export type ChosenSpansBody = Readonly<{ rule: UniverseRule; tickers: readonly string[] }>

/**
 * Where the list on screen stands (ENG-888): nothing to ask (`idle`), asked or about to be
 * (`waiting`), its answer in (`answered`, spans or none), or the ask failed (`failed`).
 */
export type ChosenSpansPhase = 'idle' | 'waiting' | 'answered' | 'failed'

export type ChosenSpans = Readonly<{
  /** The kind and stocks on screen now: a hand-picked list is asked after the wait; anything else clears. */
  chosen(kind: UniverseKind, tickers: readonly string[]): void
  /** Ask the list on screen again, after a failure. */
  retry(): void
  /** The composer left: nothing asked lands. */
  leave(): void
}>

export function chosenSpans(deps: {
  post: (body: ChosenSpansBody) => Promise<UniverseResolution>
  /**
   * The latest answer, or null (no hand-picked list, no resolver, failed). An answer for the list
   * before can land while the next one waits: the chart draws only the stocks still chosen. An
   * `unavailable` answer carries the served reason drawn in place of the chart (ENG-974).
   */
  show: (resolution: Resolved | ChosenUnavailable | null) => void
  /** Where the list on screen stands; called on every change. */
  phase?: (phase: ChosenSpansPhase) => void
  delayMs: number
  timers?: Timers
}): ChosenSpans {
  const timers: Timers = deps.timers ?? { set: (run, ms) => setTimeout(run, ms), clear: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>) }
  const gate = requestGate()
  let pending: unknown = null
  /** The list on screen, so the same list is not asked twice. */
  let asked: string | null = null
  /** The stocks the answer on screen has a span for: a list made only of them asks nothing. */
  let have: ReadonlySet<string> = new Set()
  /** The last kind and stocks on screen, for Try again. */
  let last: Readonly<{ kind: UniverseKind; tickers: readonly string[] }> | null = null
  const phase = (next: ChosenSpansPhase) => deps.phase?.(next)
  const drop = () => {
    if (pending !== null) timers.clear(pending)
    pending = null
  }
  const show = (resolution: Resolved | ChosenUnavailable | null) => {
    have = new Set(resolution?.outcome === 'resolved' ? resolution.priceSpans?.map((s) => s.ticker) ?? [] : [])
    deps.show(resolution)
  }

  async function ask(key: string, kind: UniverseKind, tickers: readonly string[]): Promise<void> {
    const ticket = gate.open()
    try {
      const resolution = await deps.post({ rule: { kind, ref: null, cap: null }, tickers })
      if (!gate.current(ticket)) return
      // A list answered with spans is drawn even when the reader has moved on (its stocks still
      // chosen keep their rows); no answer for a list since changed leaves the screen to the next one.
      // An `unavailable` answer keeps its served reason; `not_open` (no resolver) shows nothing.
      if (resolution.outcome === 'resolved') show(resolution)
      else if (asked === key) show(resolution.outcome === 'unavailable' ? resolution : null)
      if (asked === key) phase('answered')
    } catch {
      // A failure for a list the reader has since changed leaves the answer on screen to the next one.
      if (!gate.current(ticket) || asked !== key) return
      asked = null
      show(null)
      phase('failed')
    }
  }

  const api: ChosenSpans = {
    chosen(kind, tickers) {
      last = { kind, tickers }
      const key = CHOSEN_KINDS.includes(kind) && tickers.length > 0 ? JSON.stringify([kind, tickers]) : null
      if (key === asked) return
      drop()
      asked = key
      if (key === null) {
        gate.cancel()
        show(null)
        phase('idle')
        return
      }
      // Stocks removed from a list already answered: their spans are on screen, nothing to ask.
      // An answer still on its way would replace them, so it is dropped.
      if (tickers.every((t) => have.has(t))) {
        gate.cancel()
        phase('answered')
        return
      }
      // The answer on screen stays until the new one lands: rows of stocks still chosen keep their spans.
      const list = [...tickers]
      phase('waiting')
      pending = timers.set(() => {
        pending = null
        void ask(key, kind, list)
      }, deps.delayMs)
    },
    retry() {
      if (asked !== null || !last) return
      api.chosen(last.kind, last.tickers)
    },
    leave() {
      drop()
      gate.cancel()
      asked = null
      have = new Set()
    },
  }
  return api
}
