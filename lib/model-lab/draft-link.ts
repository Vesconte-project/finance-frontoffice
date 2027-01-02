import { ModelLabError, type Draft } from './contract'
import { draftOf } from './run-settings'
import { LINK_MAX_CHARS, parseDraft } from './validate'

/*
 * A test prepared outside the page and handed over in a link (docs/features/model-lab-composer.md).
 * The test travels after `#`, so it stays in the browser. `components/model-lab/PreparedLink.tsx` moves
 * it to this tab's storage and cleans the address; `components/model-lab/LinkArrival.tsx` then asks the
 * platform to read it (`POST /v1/model-lab/drafts/open`). This site never reads a link's fields.
 */

/* ---------- the platform's answer ---------- */

export const LINK_REFUSALS = ['link_damaged', 'link_out_of_date', 'unknown_symbol', 'too_many_tests'] as const
export type LinkRefusalReason = (typeof LINK_REFUSALS)[number]

export type OpenedLink = Readonly<{ outcome: 'ready'; draft: Draft }>
/** `count` and `positions` come with `unknown_symbol`: how many of the link's symbols are not known, and which. */
export type RefusedLink = Readonly<{ outcome: 'refused'; reason: LinkRefusalReason; count: number | null; positions: readonly number[] }>
export type LinkOutcome = OpenedLink | RefusedLink

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

/**
 * The route's 200 body, raw (snake_case): the whole draft, bound to no thesis and no earlier run.
 * A draft this site cannot send back unchanged reads as out of date, never as a part of it.
 */
export function parseOpenedLink(body: unknown): LinkOutcome {
  if (!isRecord(body) || !isRecord(body.draft)) throw new ModelLabError('upstream')
  let draft: Draft
  try {
    draft = parseDraft(draftOf(body.draft))
  } catch {
    return { outcome: 'refused', reason: 'link_out_of_date', count: null, positions: [] }
  }
  if (draft.thesisId !== null || draft.reuseTestId !== null || draft.registerCandidate || draft.sentence.does !== body.job) throw new ModelLabError('upstream')
  return { outcome: 'ready', draft }
}

/** The route's 409 (`PlatformError.detail`), or null when it is not one of its reasons. */
export function linkRefusal(status: number, detail: unknown): RefusedLink | null {
  if (status !== 409 || !isRecord(detail)) return null
  const reason = LINK_REFUSALS.find((r) => r === detail.reason)
  if (!reason) return null
  const whole = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 0
  return { outcome: 'refused', reason, count: whole(detail.count) ? detail.count : null, positions: Array.isArray(detail.positions) ? detail.positions.filter(whole) : [] }
}

/* ---------- in this tab ---------- */

/** The address of a prepared test. It says nothing about the test. */
export const ARRIVAL_PATH = '/lab/new/money?from=link'
/** The address parameters that name a start of their own: they win over a link. */
export const OWN_START = ['idea', 'job', 'thesis', 'reuse', 'edit', 'again'] as const

/** The link just opened, not read yet. It has no owner until a signed-in reader sees it (`readArrivals`). */
export const WAITING_KEY = 'vesconte:lab-link:v1'
/** The test open in this tab. */
export const ARRIVAL_KEY = 'vesconte:lab-draft:v1'
const KEPT_MS = 12 * 60 * 60 * 1000
const LIST_NAME_MAX = 80

/**
 * `edited` is the test as the person left it, null while it is the link's own. It may hold a choice
 * still to be finished. `lost` says the person had changed the test and the changes could not be kept.
 */
export type StoredArrival = Readonly<{
  link: string
  at: number
  userId: string | null
  edited: Draft | null
  /** The name of the list the changes took their stocks from. */
  list?: string
  lost?: true
}>
type Waiting = Readonly<{ link: string; at: number }>
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

/**
 * Takes a test out of the address: on the composer's page, or on the sign-in that leads back to it,
 * where a browser sent there by the server still carries what follows `#`. Anything after `#` that
 * carries a pair leaves the composer's address. It is a test when one of the fields every test names is
 * in it, as an application may rewrite a link it passes on: whether it is whole is for the platform to
 * say. With none of them it is another service's: the page asked for opens, and the sign-in keeps its
 * own. The page's own anchors carry no pair.
 *
 * Its source is also the text of an inline script (`LINK_SCRIPT`), so it stands alone: it uses its
 * parameters and what a browser has, and nothing else of this file.
 */
export function takeLink(arrival: string, waitingKey: string, ownStart: readonly string[], maxChars: number): void {
  const { origin, pathname, search, hash } = window.location
  if (!/=|%(25)*3D/i.test(hash)) return
  const signIn = /^\/sign-in(\/|$)/.test(pathname)
  let asked: URL
  try {
    asked = new URL(signIn ? (new URLSearchParams(search).get('redirect_url') ?? '') : pathname + search, origin)
  } catch {
    return
  }
  if (asked.origin !== origin || !/^\/lab\/new(\/money)?\/?$/.test(asked.pathname)) return
  const test = /(^|[^a-z_])(outcome|stocks|days|measures)(=|%(25)*3D)/i.test(hash)
  if (signIn && !test) return
  const taken = test && !ownStart.some((name) => asked.searchParams.has(name))
  if (taken) {
    try {
      window.sessionStorage.setItem(waitingKey, JSON.stringify({ link: hash.slice(1, maxChars + 1), at: Date.now() }))
    } catch {
      /* the browser keeps nothing for this site: the address is cleaned all the same */
    }
  }
  // With no state of its own, the router takes the clean address as the page's (Next's `replaceState`).
  window.history.replaceState(null, '', pathname + search)
  if (taken) window.location.replace(signIn ? `/sign-in?redirect_url=${encodeURIComponent(arrival)}` : arrival)
}

const TAKE = [ARRIVAL_PATH, WAITING_KEY, OWN_START, LINK_MAX_CHARS] as const

/** The same, once the page runs (`components/model-lab/PreparedLink.tsx`). */
export const takePreparedLink = () => takeLink(...TAKE)

/** The same, as the page is read, before it runs. */
export const LINK_SCRIPT = `(${takeLink.toString()})(${TAKE.map((value) => JSON.stringify(value)).join(',')})`

function readItem(store: Store, key: string, now: number): Record<string, unknown> | null {
  try {
    const value: unknown = JSON.parse(store.getItem(key) ?? 'null')
    if (isRecord(value) && typeof value.link === 'string' && typeof value.at === 'number' && value.at <= now && now - value.at < KEPT_MS) return value
  } catch {
    /* unreadable: as if it were not there */
  }
  return null
}

function drop(store: Store, key: string) {
  try {
    store.removeItem(key)
  } catch {
    /* no storage: nothing was kept */
  }
}

/** The person's test as they left it. A benchmark ticker still to be picked is the one choice a draft can hold unfinished. */
function readEdited(value: unknown): Draft {
  const unpicked = isRecord(value) && isRecord(value.sentence) && value.sentence.benchmark === 'ticker' && (value.benchmarkSymbol ?? null) === null
  if (!unpicked) return parseDraft(value)
  return { ...parseDraft({ ...value, benchmarkSymbol: 'X' }), benchmarkSymbol: undefined }
}

/**
 * What this tab holds for this person. What another person left, or is past its 12 hours, is deleted
 * here. A waiting link nobody has seen yet, such as one opened before the sign-in, is theirs from now on.
 */
export function readArrivals(store: Store, userId: string, now: number): Readonly<{ current: StoredArrival | null; waiting: Waiting | null }> {
  let waiting = readItem(store, WAITING_KEY, now)
  if (waiting && (waiting.userId ?? userId) !== userId) waiting = null
  const stored = readItem(store, ARRIVAL_KEY, now)
  let current: StoredArrival | null = null
  if (stored && stored.userId === userId) {
    let edited: Draft | null = null
    let lost = stored.lost === true
    try {
      edited = stored.edited ? readEdited(stored.edited) : null
    } catch {
      // Changes this page cannot draw, such as an older version's: the link's own test opens, and says so.
      lost = true
    }
    current = { link: stored.link as string, at: stored.at as number, userId, edited, ...(edited && typeof stored.list === 'string' && stored.list.length <= LIST_NAME_MAX ? { list: stored.list } : {}), ...(lost ? { lost } : {}) }
  }
  if (!current) drop(store, ARRIVAL_KEY)
  // The same link opened again is the test already here, with its changes.
  if (!waiting || waiting.link === current?.link) {
    drop(store, WAITING_KEY)
    return { current, waiting: null }
  }
  const { link, at } = waiting as Waiting
  if (waiting.userId === undefined) {
    try {
      store.setItem(WAITING_KEY, JSON.stringify({ link, at, userId }))
    } catch {
      // It cannot be marked: it opens on this visit, and is not left for whoever comes next.
      drop(store, WAITING_KEY)
    }
  }
  return { current, waiting: { link, at } }
}

export const dropWaiting = (store: Store) => drop(store, WAITING_KEY)
export const dropArrival = (store: Store) => drop(store, ARRIVAL_KEY)

/** Keeps the open test as it stands. When the browser cannot, no older version of it is left to come back. */
export function keepArrival(store: Store, arrival: StoredArrival) {
  const put = (kept: StoredArrival) => {
    try {
      store.setItem(ARRIVAL_KEY, JSON.stringify(kept))
      return true
    } catch {
      return false
    }
  }
  if (put(arrival)) return
  drop(store, ARRIVAL_KEY)
  if (arrival.edited) put({ ...arrival, edited: null, list: undefined, lost: true })
}
