import type { ResultBlock, ResultBlockState } from './contract'

/*
 * The report as a list of blocks (K-architecture §2.10, N-decisions §10.3 FO-0). The
 * backend does not serve the list yet. When it does, the reader is strict inside a block
 * it knows and tolerant of an id it does not: that block draws as a generic table of its
 * values, never as a failed page, so a new block can ship backend first.
 */

const STATES: readonly ResultBlockState[] = ['ok', 'not_applicable', 'not_evaluated', 'locked']
const BLOCK_ID = /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)*$/

/** Block ids this frontoffice draws with their own component. None yet: every served block is generic. */
export const KNOWN_BLOCK_IDS: ReadonlySet<string> = new Set<string>()

const isRecord = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value)

/**
 * The served block list. `undefined` when absent (today's backends); null when it is not a
 * list. A block whose id, state or reason does not fit is left out and counted in `dropped`.
 */
export function readResultBlocks(value: unknown): { blocks: readonly ResultBlock[]; dropped: number } | null | undefined {
  if (value === undefined) return undefined
  if (!Array.isArray(value)) return null
  const blocks: ResultBlock[] = []
  let dropped = 0
  for (const item of value) {
    const block = readBlock(item)
    if (block) blocks.push(block)
    else dropped += 1
  }
  return { blocks, dropped }
}

function readBlock(value: unknown): ResultBlock | null {
  if (!isRecord(value)) return null
  const id: unknown = value.id
  if (typeof id !== 'string' || id.length > 96 || !BLOCK_ID.test(id)) return null
  if (!(STATES as readonly unknown[]).includes(value.state)) return null
  const raw: unknown = value.reason
  if (raw !== undefined && raw !== null && typeof raw !== 'string') return null
  const reason = typeof raw === 'string' ? raw : null
  // A block that is not drawn says why; a drawn block carries its data.
  if (value.state !== 'ok' && reason === null) return null
  return { id, state: value.state as ResultBlockState, reason, data: value.state === 'ok' ? (value.data ?? null) : null }
}

export const isKnownBlock = (block: ResultBlock): boolean => KNOWN_BLOCK_IDS.has(block.id)

/* ---------- the generic table ---------- */

export type Cell = string | number | boolean | null
/** One value per row; a value that is not a plain number, word or yes/no is null (drawn as missing). */
export type GenericTable = Readonly<{
  /** `key: value` pairs from the block's top level. */
  metrics: readonly Readonly<{ label: string; value: Cell }>[]
  /** Each list of rows at the top level, with the union of its keys as columns. */
  tables: readonly Readonly<{ label: string; columns: readonly string[]; rows: readonly (readonly Cell[])[] }>[]
}>

export const MAX_GENERIC_ROWS = 200
const MAX_COLUMNS = 12

function cell(value: unknown): Cell {
  if (typeof value === 'string' || typeof value === 'boolean') return value
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

/** `n_permutations` → "N permutations": the backend's key in plain words, never invented. */
export const keyLabel = (key: string): string => {
  const words = key.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[_.]+/g, ' ').trim().toLowerCase()
  return words ? words[0]!.toUpperCase() + words.slice(1) : key
}

/** The block's data as metrics and tables. Nested objects and lists of non-rows are left out. */
export function genericTable(data: unknown): GenericTable {
  const metrics: { label: string; value: Cell }[] = []
  const tables: { label: string; columns: string[]; rows: Cell[][] }[] = []
  if (!isRecord(data)) return { metrics, tables }
  for (const [key, value] of Object.entries(data)) {
    if (Array.isArray(value)) {
      const rows = value.filter(isRecord).slice(0, MAX_GENERIC_ROWS)
      if (!rows.length) continue
      const columns = [...new Set(rows.flatMap((row) => Object.keys(row)))].slice(0, MAX_COLUMNS)
      tables.push({ label: keyLabel(key), columns: columns.map(keyLabel), rows: rows.map((row) => columns.map((c) => cell(row[c]))) })
    } else if (!isRecord(value)) {
      metrics.push({ label: keyLabel(key), value: cell(value) })
    }
  }
  return { metrics, tables }
}
