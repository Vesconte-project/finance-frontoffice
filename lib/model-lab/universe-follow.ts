import { requestGate } from './composer-steps'
import type { Draft } from './contract'
import type { UniverseKind, UniverseRule } from './read-models'
import { resolveForDraft, type UniverseResolution } from './universes'

/**
 * How the composer's rule list follows the test it is for (finance-backend ENG-707). A rule's
 * members are admitted by their prices in the test's own period, so the list is asked with the
 * draft, and asked again when that period moves. Kept out of the component so every step of it
 * has a test (`tests/model-lab-universe-follow.test.ts`).
 */

export type RuleListState =
  | Readonly<{ phase: 'idle' }>
  | Readonly<{ phase: 'loading' }>
  | Readonly<{ phase: 'failed' }>
  | Readonly<{ phase: 'answered'; resolution: UniverseResolution }>

type Timers = Readonly<{ set(run: () => void, ms: number): unknown; clear(handle: unknown): void }>

export type RuleListFollower = Readonly<{
  /** The draft as it is now: the one a request made from here on is asked with. */
  drafted(draft: Draft): void
  /** Build the list of a rule now ("Build list", or a kind that needs no reference). */
  resolve(kind: UniverseKind, reference: string): Promise<void>
  /** The test's period moved: ask the rule on screen again, once the reader stops changing it. */
  periodMoved(): void
  /** The reader left this rule (picked another kind): nothing asked for it lands or is asked. */
  leave(): void
}>

export function ruleListFollower(deps: {
  post: (body: Readonly<{ rule: UniverseRule; draft?: Draft }>) => Promise<UniverseResolution>
  show: (state: RuleListState) => void
  setAssets: (tickers: string[]) => void
  /**
   * True from the moment the period moved until the list for the new period lands or fails,
   * the wait before the request included. The list on screen is then for another period: a
   * quote of it must not start a run (`runAllowed`).
   */
  updating?: (updating: boolean) => void
  delayMs: number
  timers?: Timers
}): RuleListFollower {
  const timers: Timers = deps.timers ?? { set: (run, ms) => setTimeout(run, ms), clear: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>) }
  /**
   * The rule last asked. Its list follows the period when it is a rule's members (`period`),
   * never when it is the reader's own list (`own`); `asking` is a first answer still on its way.
   */
  let asked: { kind: UniverseKind; reference: string; follows: 'asking' | 'period' | 'own' } | null = null
  const gate = requestGate()
  let pending: unknown = null
  let draft: Draft | null = null
  let stale = false
  const mark = (next: boolean) => {
    if (stale === next) return
    stale = next
    deps.updating?.(next)
  }
  const drop = () => {
    if (pending !== null) timers.clear(pending)
    pending = null
  }

  async function ask(kind: UniverseKind, reference: string, again: boolean): Promise<void> {
    // A request made now replaces one waiting for the reader to stop.
    drop()
    const rule: UniverseRule = { kind, ref: kind === 'sector' || kind === 'country' ? reference.trim() : null, cap: null }
    // Only the latest request's answer lands: a late list never fills a kind picked since.
    const ticket = gate.open()
    asked = { kind, reference, follows: again ? 'period' : 'asking' }
    if (!again) {
      // Asked again for a moved period, the list on screen stays until the new one lands.
      mark(false)
      deps.show({ phase: 'loading' })
      deps.setAssets([])
    }
    try {
      // The list is the answer, so the draft goes without the stocks it holds now.
      // Before any draft is known the rule is asked alone: today's list.
      const resolution = draft ? await resolveForDraft(deps.post, rule, { ...draft, assets: [] }) : await deps.post({ rule })
      if (!gate.current(ticket)) return
      // Only a rule's members follow the test's period; a chosen list is the reader's own.
      asked = { kind, reference, follows: resolution.outcome === 'resolved' && resolution.membership === 'current' ? 'period' : 'own' }
      deps.show({ phase: 'answered', resolution })
      deps.setAssets(resolution.outcome === 'resolved' ? [...resolution.tickers] : [])
      // A first answer that came while the period moved is for the period before: the wait goes on.
      if (pending === null || asked.follows === 'own') mark(false)
    } catch {
      if (!gate.current(ticket)) return
      // A list for another period is not kept: the reader builds it again.
      deps.show({ phase: 'failed' })
      deps.setAssets([])
      mark(false)
    }
  }

  return {
    drafted(next) {
      draft = next
    },
    resolve: (kind, reference) => ask(kind, reference, false),
    periodMoved() {
      drop()
      if (!asked || asked.follows === 'own') return
      mark(true)
      pending = timers.set(() => {
        pending = null
        // Read when it fires: the rule may have changed, or been left, while it waited.
        const now = asked
        if (now && now.follows !== 'own') void ask(now.kind, now.reference, true)
        else mark(false)
      }, deps.delayMs)
    },
    leave() {
      drop()
      gate.cancel()
      asked = null
      mark(false)
    },
  }
}

/**
 * Whether Run may send the draft. The quote must be ready, of this draft and without a block,
 * and the stocks must be the list for the test's period: while a rule list is being asked again
 * (`listUpdating`) the quote on screen priced the list of the period before, and the run sends
 * its stocks, not the rule.
 */
export function runAllowed(state: Readonly<{ quoteNeeded: boolean; quoteReady: boolean; blocked: boolean; sending: boolean; listUpdating: boolean }>): boolean {
  return state.quoteNeeded && state.quoteReady && !state.blocked && !state.sending && !state.listUpdating
}
