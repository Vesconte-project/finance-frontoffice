/*
 * Whether this browser is connected to the reader's AI, and the closed box with their key.
 *
 * The chat frame closes the box and only it can open it: the secret that does is a cookie of the
 * frame's own address (`components/assistant/frame/box.ts`). This side keeps the box, with whose it
 * is and until when, and hands it over to the frame. Every tab of the site shares it.
 *
 * The header of every page brings this file, so it holds no words and imports nothing.
 *
 * A page that shows the connection needs `connectionHere`, `subscribeConnection` and `disconnect`:
 *   useSyncExternalStore(subscribeConnection, () => connectionHere(userId), () => NOT_CONNECTED)
 */

const KEPT = 'vesconte:assistant-connection'

/** Where the reader sees, changes and deletes their keys at OpenRouter. */
export const OPENROUTER_KEYS = 'https://openrouter.ai/settings/keys'

export type Connection = Readonly<{
  /** When this browser stops using the key, as a time. */
  until: number
  /** When the key ends at OpenRouter, as it said on connecting; null when it has no date there. Disconnecting here does not change it. */
  worksUntil: number | null
}>
/** What this browser keeps for one reader. Without a box, the key of the last one has ended. */
export type Kept = Connection & Readonly<{ reader: string; box: string | null; /** The frame could not open it. */ stuck?: true }>

/** The connection as a page shows it. `until` is null where the browser keeps nothing: it then lasts until this page is reloaded. */
export type ConnectionHere =
  | Readonly<{ status: 'none' | 'ended' }>
  | Readonly<{ status: 'connected'; until: number | null; worksUntil: number | null }>
export const NOT_CONNECTED: ConnectionHere = { status: 'none' }

const listeners = new Set<() => void>()
const tell = () => listeners.forEach((listener) => listener())
const isTime = (value: unknown) => typeof value === 'number' && !Number.isNaN(new Date(value).getTime())

/** The last text read and what it says, so that the same text is the same object. */
let last: { text: string | null; kept: Kept | null } = { text: null, kept: null }

function read(): Kept | null {
  let text: string | null = null
  try { text = window.localStorage.getItem(KEPT) } catch { /* Nothing is kept without storage. */ }
  if (text !== last.text) last = { text, kept: parse(text) }
  return last.kept
}

function parse(text: string | null): Kept | null {
  try {
    const kept = JSON.parse(text ?? 'null') as Kept | null
    return kept && typeof kept.reader === 'string' && (kept.box === null || typeof kept.box === 'string') && isTime(kept.until) && (kept.worksUntil === null || isTime(kept.worksUntil)) ? kept : null
  } catch {
    return null
  }
}

/** Whether the browser took it. */
function write(kept: Kept | null): boolean {
  let taken = true
  try {
    if (kept) window.localStorage.setItem(KEPT, JSON.stringify(kept))
    else window.localStorage.removeItem(KEPT)
  } catch { taken = false }
  tell()
  return taken
}

/** The connection of the conversation open in this page, where the browser could not keep it. */
let unkept: (Connection & Readonly<{ reader: string }>) | null = null

/** That connection, of this reader. */
export const unkeptFor = (reader: string | null | undefined): Connection | null => (unkept?.reader === reader ? unkept : null)

/** The conversation that held it ended, or found its key ended. */
export function letGo() {
  if (!unkept) return
  unkept = null
  tell()
}

/** All that this browser keeps for this reader, connected or not. */
export function keptFor(reader: string | null | undefined): Kept | null {
  const kept = read()
  return kept?.reader === reader ? kept : null
}

/** This reader's connection in this browser, or null. */
export function readConnection(reader: string | null | undefined): Connection | null {
  const kept = keptFor(reader)
  return kept?.box && !kept.stuck && Date.now() < kept.until ? kept : null
}

/** Whether this reader was connected here until their key ended. */
export function connectionEnded(reader: string | null | undefined): boolean {
  const kept = keptFor(reader)
  return kept !== null && (kept.box === null || Date.now() >= kept.until)
}

let shown: ConnectionHere = NOT_CONNECTED

/** What to show this reader of their connection. The same answer is the same object. */
export function connectionHere(reader: string | null | undefined): ConnectionHere {
  const passing = unkeptFor(reader)
  const now = passing ?? readConnection(reader)
  const next: ConnectionHere = now && Date.now() < now.until
    ? { status: 'connected', until: passing ? null : now.until, worksUntil: now.worksUntil }
    : { status: passing || connectionEnded(reader) ? 'ended' : 'none' }
  if (JSON.stringify(next) !== JSON.stringify(shown)) shown = next
  return shown
}

/** Told when the connection changes, in this tab or another. */
export function subscribeConnection(listener: () => void) {
  const other = ({ key }: StorageEvent) => { if (key === KEPT || key === null) listener() }
  listeners.add(listener)
  window.addEventListener('storage', other)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', other)
  }
}

/** Forgets the key in this browser: every conversation open in it ends. The key itself stays valid at OpenRouter. */
export function disconnect() {
  letGo()
  if (read()) write(null)
}

/** The closed box to hand to this reader's frame, opened before or not. */
export const boxOf = (reader: string | null | undefined): string | null => keptFor(reader)?.box ?? null

/** This reader connected. The frame's box takes the place of the one before; false where there is none, or no place for it. */
export function keepConnection(reader: string, { box, until, worksUntil }: Connection & { box: string | null }): boolean {
  unkept = null
  if (box !== null && write({ reader, box, until, worksUntil })) return true
  unkept = { reader, until, worksUntil }
  tell()
  return false
}

/** What the frame said of this box. One that did not open is kept, since another tab may be changing it; one whose key ended goes, and that it ended is kept. */
export function boxWas(outcome: 'opened' | 'stuck' | 'ended', box: string) {
  const kept = read()
  if (kept?.box !== box) return
  const { reader, until, worksUntil } = kept
  if (outcome === 'ended') write({ reader, box: null, until, worksUntil })
  else if (Boolean(kept.stuck) !== (outcome === 'stuck')) write({ reader, box, until, worksUntil, ...(outcome === 'stuck' ? { stuck: true } : {}) })
}

let present: string | null | undefined

/**
 * Who is signed in, once known and at each change. The box goes when its reader leaves, and when
 * somebody else is there. A page that finds nobody leaves it: it is handed to its reader alone.
 */
export function setConnectionReader(reader: string | null | undefined) {
  const left = present
  if (reader === undefined) return
  present = reader
  if (reader === null ? left : !keptFor(reader) && !unkeptFor(reader)) disconnect()
}
