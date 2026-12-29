/*
 * The AI apps that read with one reader's account, as the account page shows them. No React and no
 * Clerk: the page hands in who is signed in and the way to ask, and the tests hand in stand-ins.
 *
 * Four rules decide what an app is shown as:
 *
 * - What a press did comes from its own answer. That answer outranks a list whose reading began
 *   before it, and any list read later wins, all by the server's clock.
 * - An answer that is lost says nothing: the app is `unconfirmed` until a list tells. One that
 *   shows what was asked tells at once. One that does not tells only when it was asked for
 *   `STILL_CHANGING_MS` after the loss, because the change may still be under way.
 * - Reading again is a request of its own, never a refresh: that would act on whatever page the
 *   reader is on by then. It is made only while the account page is shown, so whoever leaves with an
 *   app unconfirmed has the list read when they return.
 * - All of it belongs to one person. An answer that comes when someone else is signed in is dropped.
 */
import { ToolsError, type AiConnection as ServedConnection, type ToolsClient } from '../assistant/tools-client'
import { ACCOUNT_COPY } from './copy'
import type { AccountActions, ActionResult, AiAppsServed, AiConnection, Read } from './model'

/** How long the backend may still be at a change whose answer was lost. */
export const STILL_CHANGING_MS = 5_000
/** When the list is asked for after a loss, counted from it, until it tells. Later, only when the reader comes back to the page. */
const ASKED_AT_MS = [0, STILL_CHANGING_MS, 15_000, 30_000]
/** Long enough to see that "Try again" was taken before the block says again that it did not load. */
const AGAIN_WAIT_MS = 400

type Press = 'block' | 'allow'
const AFTER: Readonly<Record<Press, 'active' | 'blocked'>> = { block: 'blocked', allow: 'active' }

export type AiAppsService = Readonly<{
  /** Who is signed in in this browser now. Null for nobody. */
  person(): string | null
  /** The way to ask the backend for whoever that is. */
  client(): Pick<ToolsClient, 'connectionsRead' | 'block' | 'allow'>
  /** Milliseconds that only go forward. */
  now(): number
  wait(ms: number): Promise<void>
}>

export type AiApps = Readonly<{
  read(): Read<readonly AiConnection[]>
  subscribe(listener: () => void): () => void
  /** The list the server sent with the page. */
  served(answer: AiAppsServed): void
  /** The page is shown, until what this returns is called. Coming back to it reads the list again. */
  shown(): () => void
  /** The reader is back at the page, from another tab or from having no connection. */
  look(): void
  actions: Pick<AccountActions, 'blockConnection' | 'allowConnection' | 'retryAi'>
}>

export const appOf = ({ id, clientHost, status, firstSeenAt, lastUsedAt }: ServedConnection): AiConnection =>
  ({ id, host: clientHost, status, firstSeenAt, lastUsedAt })

const LOADING = { status: 'loading' } as const

/**
 * Whether the press certainly did nothing: the backend refused it in its own words, or it was turned
 * away before it (signed out, closed). Anything else, a server that did not answer included, may have
 * been carried out.
 */
function refusedBy(error: unknown): ToolsError | null {
  if (!(error instanceof ToolsError)) return null
  return error.reference !== null || (error.status !== undefined && error.status >= 400 && error.status < 500) ? error : null
}

export function aiApps(person: string, service: AiAppsService): AiApps {
  let list: Readonly<{ readAt: number; apps: readonly AiConnection[] }> | null = null
  let failed = false
  /** What each press did, and the server's time of its answer. */
  const changes = new Map<string, Readonly<{ now: 'active' | 'blocked' | 'gone'; answeredAt: number }>>()
  /** The presses nobody knows the result of. */
  const doubts = new Map<string, Readonly<{ asked: Press; lostAt: number }>>()
  let pages = 0
  let visits = 0
  let round = 0
  let drawn: Read<readonly AiConnection[]> = LOADING
  const listeners = new Set<() => void>()

  const isTheirs = () => service.person() === person

  function shownAs(app: AiConnection): AiConnection {
    const doubt = doubts.get(app.id)
    if (doubt) return { ...app, status: 'unconfirmed', asked: doubt.asked }
    const change = changes.get(app.id)
    return change && list && change.answeredAt > list.readAt ? { ...app, status: change.now } : app
  }

  function draw() {
    drawn = list ? { status: 'ready', value: list.apps.map(shownAs) } : failed ? { status: 'failed' } : LOADING
    listeners.forEach((listener) => listener())
  }

  function take(readAt: number, apps: readonly AiConnection[]) {
    if (!list || readAt > list.readAt) list = { readAt, apps }
    failed = false
  }

  /** Asks for the list from here. False when it did not come. */
  async function ask(): Promise<boolean> {
    if (!isTheirs()) return false
    const asked = service.now()
    try {
      const { readAt, connections } = await service.client().connectionsRead()
      if (!isTheirs()) return false
      const apps = connections.map(appOf)
      for (const [id, doubt] of doubts) {
        if (asked < doubt.lostAt) continue
        const app = apps.find((one) => one.id === id)
        if (!app || app.status === AFTER[doubt.asked] || asked - doubt.lostAt >= STILL_CHANGING_MS) doubts.delete(id)
      }
      take(readAt, apps)
      draw()
      return true
    } catch {
      return false
    }
  }

  /** Reads until every app is known again, or the times to ask are over. A newer round takes its place. */
  async function settle() {
    const mine = ++round
    let waited = 0
    for (const at of ASKED_AT_MS) {
      if (at > waited) await service.wait(at - waited)
      waited = at
      if (mine !== round || pages === 0 || doubts.size === 0) return
      await ask()
    }
  }

  function look() {
    if (pages === 0) return
    if (doubts.size > 0) void settle()
    // The first list is still on its way with the page, or its failure has a button of its own.
    else if (list) void ask()
  }

  async function press(asked: Press, id: string): Promise<ActionResult> {
    if (!isTheirs()) return { ok: false, reason: 'failed' }
    try {
      const answeredAt = await service.client()[asked](id)
      if (answeredAt === null) throw new Error('The answer does not say when it was given')
      doubts.delete(id)
      changes.set(id, { now: AFTER[asked], answeredAt })
      draw()
      return { ok: true }
    } catch (error) {
      const refused = refusedBy(error)
      if (refused?.code === 'connection_not_found') {
        doubts.delete(id)
        if (refused.answeredAt !== undefined) changes.set(id, { now: 'gone', answeredAt: refused.answeredAt })
        draw()
        return { ok: false, reason: 'refused', message: ACCOUNT_COPY.ai.app.goneLine }
      }
      // It is refused before anything is changed, and only an app that is not active meets it.
      if (refused?.code === 'too_many_connections') {
        doubts.delete(id)
        draw()
        return { ok: false, reason: 'refused', message: ACCOUNT_COPY.ai.app.full }
      }
      // A refusal is about this press alone: one before it whose answer was lost is still unknown.
      if (refused && !doubts.has(id)) return { ok: false, reason: refused.code === 'budget_exceeded' || refused.code === 'busy' ? 'limited' : 'failed' }
      doubts.set(id, { asked, lostAt: service.now() })
      draw()
      void settle()
      return { ok: false, reason: 'unconfirmed' }
    }
  }

  async function retry() {
    if (list || !failed) return
    failed = false
    draw()
    const [came] = await Promise.all([ask(), service.wait(AGAIN_WAIT_MS)])
    if (came || list) return
    failed = true
    draw()
  }

  return {
    read: () => drawn,
    subscribe: (listener) => {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
    served: (answer) => {
      if (answer.reader !== person) return
      if (answer.ok) take(answer.readAt, answer.apps)
      else if (list) return
      else failed = true
      draw()
    },
    shown: () => {
      pages += 1
      visits += 1
      if (visits > 1) look()
      return () => { pages -= 1 }
    },
    look,
    actions: {
      blockConnection: (id) => press('block', id),
      allowConnection: (id) => press('allow', id),
      retryAi: () => void retry(),
    },
  }
}

/** Kept while the browser stays on the site, so that a press answered on another page is known on the way back. Of one person only. */
let kept: Readonly<{ person: string; apps: AiApps }> | null = null
export function aiAppsOf(person: string, service: AiAppsService): AiApps {
  // The server draws pages for everyone, so nothing is kept there.
  if (typeof window === 'undefined') return aiApps(person, service)
  if (kept?.person !== person) kept = { person, apps: aiApps(person, service) }
  return kept.apps
}
