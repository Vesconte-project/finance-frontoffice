import { goToClosingPage, saysAccountClosing } from '../account/closing'
import { formatDay } from '../format-date'
import { askRemoval, parseRemoval, reachedTheDay, removableKinds, removalRows, undoRemoval, type Fetcher, type Removal, type RemovalAnswer } from '../removals'
import { labHref, RUN } from './ia'

/*
 * What the Model Lab deletes, on the site's one client for it (`lib/removals.ts`): out of every list
 * and read at once, and back as it was for 30 days.
 */

/**
 * Each kind, by the backend's name for it. A run is named by its test id, never by its job's. `href`
 * is where the list leads once the thing is back. A new kind is one line here.
 */
export const LAB_THINGS = {
  thesis: { name: 'Thesis', href: (id: string) => labHref.thesis(id) },
  run: { name: RUN.title, href: (id: string) => labHref.run(id) },
  definition: { name: 'Set', href: () => labHref.featureSets() },
} as const
export type LabKind = keyof typeof LAB_THINGS
export const isLabKind = (kind: unknown): kind is LabKind => typeof kind === 'string' && Object.hasOwn(LAB_THINGS, kind)

/** One thing that can come back. */
export type LabRemoval = Omit<Removal, 'kind' | 'targetId'> & Readonly<{ kind: LabKind; targetId: string }>
export type LabRemovals = Readonly<{
  /** What the backend deletes now: a delete action is drawn for these alone. */
  deletable: readonly LabKind[]
  /** What was deleted and can come back, newest first. */
  deleted: readonly LabRemoval[]
}>

/**
 * The Lab's part of `GET /v1/removals`: never the account's own request, nor a kind that another part
 * of the site deletes. Undefined when the list, or one of the Lab's rows in it, cannot be read.
 */
export function labRemovals(body: unknown): LabRemovals | undefined {
  const rows = removalRows(body)?.filter((row) => isLabKind((row as { kind?: unknown } | null)?.kind)).map(parseRemoval)
  if (!rows?.every((row): row is LabRemoval => row?.targetId != null)) return undefined
  return { deletable: removableKinds(body).filter(isLabKind), deleted: rows.filter((row) => row.state === 'waiting') }
}

/* ---------- Words ---------- */

/** Each closed refusal in one short sentence. The same press would only meet it again. */
export const REMOVAL_REFUSED: Readonly<Record<string, string>> = {
  // The hold-out of a finished run is a job of its own (ENG-504), and the backend refuses with the same code while it is open.
  run_active: 'The run, or its hold-out, is still queued or running. Cancel it or wait, then delete.',
  run_model_proposed: 'Its model is proposed. Withdraw the proposal first.',
  thesis_run_active: 'One of its runs or hold-outs is still queued or running. Cancel it or wait, then delete.',
  thesis_model_proposed: 'Its model is proposed. Withdraw the proposal first.',
  read_only_role: 'Your role can only read.',
  erasing: 'It is being erased and can’t come back.',
  parent_deleted: 'Bring back its thesis first.',
}
export const REMOVAL_SAID = {
  /** Another refusal, which asking again would not change. */
  other: 'That can’t be done now.',
  tooManyToday: 'Too many deletions today. Try again tomorrow.',
  tooFast: 'Too many requests. Wait a little, then try again.',
  signedOut: 'Sign in again to continue.',
  unavailable: 'Not available right now. Try again later.',
  /** The answer was lost: asking again is safe, and settles it. */
  unknown: 'That may not have gone through. Try again.',
  /** The request is no longer there to take back. */
  gone: 'It was already brought back or erased.',
} as const

/** What goes with the press, in the dialog's title: `thesis and its runs`, `run and its model`. */
export function whatGoes(kind: LabKind, runs: number, models: number, called?: string): string {
  const name = called ?? LAB_THINGS[kind].name.toLowerCase()
  const its = [...(runs ? [runs === 1 ? RUN.one : RUN.many] : []), ...(models ? [models === 1 ? 'model' : 'models'] : [])]
  return its.length > 1 ? `${name}, ${its.join(' and ')}` : [name, ...its].join(' and its ')
}

/** What to press to bring a thing back, and where it leads. */
export type WayBack = Readonly<{ request: string; kind: LabKind; href: string }>

/** One row of "Recently deleted", with the backend's own dates. A run leads with its number: its title is its thesis's sentence, the same for each of them (`of`). */
export type DeletedRow = WayBack & Readonly<{ name: string; of: string | null; deleted: string; gone: string; waitsFor: string | null }>
export function deletedRow(removal: LabRemoval, now: Date = new Date()): DeletedRow {
  const { id, kind, targetId, title, number, askedAt, eraseAfter, parentDeleted } = removal
  const { name, href } = LAB_THINGS[kind]
  const deleted = `Deleted ${formatDay(askedAt, now)}.`
  return {
    request: id, kind, href: href(targetId),
    ...(number === null ? { name: title ?? name, of: null, deleted: `${name} · ${deleted}` } : { name: `${name} ${number}`, of: title, deleted }),
    // Past its day and still here: it can come back, and can also go at any moment.
    gone: Date.parse(eraseAfter) > now.getTime() ? `Gone for good on ${formatDay(eraseAfter, now)}.` : 'It can be erased at any moment.',
    waitsFor: parentDeleted ? REMOVAL_REFUSED.parent_deleted : null,
  }
}

/* ---------- Asking, and bringing back ---------- */

/** It went through. `request`: what takes it back; null when it was already gone, or is back. */
export type Done = Readonly<{ state: 'done'; text: string; request: string | null }>
/** `refused`: the same press would only meet it again. `failed`: it can be pressed again. */
export type RemovalProblem = Readonly<{ state: 'refused' | 'failed'; reason: string; text: string }>

const problem = (state: RemovalProblem['state'], reason: string, text: string): RemovalProblem => ({ state, reason, text })

function problemOf(answer: RemovalAnswer | null): RemovalProblem {
  if (answer === null) return problem('failed', 'unknown', REMOVAL_SAID.unknown)
  const { status, reason } = answer
  if ((status === 403 || status === 409) && typeof reason === 'string' && Object.hasOwn(REMOVAL_REFUSED, reason)) return problem('refused', reason, REMOVAL_REFUSED[reason])
  if (status === 429) return reachedTheDay(answer) ? problem('refused', 'too_many_today', REMOVAL_SAID.tooManyToday) : problem('failed', 'too_fast', REMOVAL_SAID.tooFast)
  if (status === 401) return problem('failed', 'signed_out', REMOVAL_SAID.signedOut)
  if (status === 503) return problem('failed', 'unavailable', REMOVAL_SAID.unavailable)
  return status >= 500 ? problem('failed', 'unknown', REMOVAL_SAID.unknown) : problem('refused', 'other', REMOVAL_SAID.other)
}

/** Null when no answer came back. An account closed meanwhile leaves for its own page and never answers. */
async function answerOf(act: Promise<RemovalAnswer>): Promise<RemovalAnswer | null> {
  const answer = await act.catch(() => null)
  return answer && saysAccountClosing(answer.status, answer.body) ? goToClosingPage() : answer
}

const wentThrough = (answer: RemovalAnswer | null): answer is RemovalAnswer => answer !== null && answer.status >= 200 && answer.status < 300

export async function deleteThing(kind: LabKind, id: string, fetcher: Fetcher): Promise<Done | RemovalProblem> {
  const answer = await answerOf(askRemoval(fetcher, { kind, id }))
  // Deleted from another tab, or with its thesis: there is nothing left to press here.
  if (answer?.status === 404) return { state: 'done', text: 'Already deleted.', request: null }
  if (!wentThrough(answer)) return problemOf(answer)
  return { state: 'done', text: `${LAB_THINGS[kind].name} deleted.`, request: parseRemoval(answer.body)?.id ?? null }
}

export async function bringBack({ request, kind }: Pick<WayBack, 'request' | 'kind'>, fetcher: Fetcher): Promise<Done | RemovalProblem> {
  const answer = await answerOf(undoRemoval(fetcher, request))
  if (answer?.status === 404) return problem('refused', 'gone', REMOVAL_SAID.gone)
  if (!wentThrough(answer)) return problemOf(answer)
  return answer.body?.state === 'undone' ? { state: 'done', text: `${LAB_THINGS[kind].name} brought back.`, request: null } : problemOf(null)
}
