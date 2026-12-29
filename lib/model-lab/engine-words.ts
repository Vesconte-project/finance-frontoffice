/*
 * The programs that calculate a run, in plain words. The backend names an engine by its repository
 * and a version by its commit; a reader meets these words on a run's receipt and where two runs are
 * compared. The list has every program a worker can record. The run engine is the worker itself: it
 * prepares the data and starts the others. A test platform also records the Lab's own code.
 */
const ENGINES = [
  ['finance-ml-lab', 'Model engine'],
  ['finance-strategy-lab', 'Rules engine'],
  ['finance-backtest', 'Backtest engine'],
  ['finance-feature-store', 'Feature engine'],
  ['finance-research-orchestrator', 'Run engine'],
  ['finance-backend', 'Lab code'],
] as const

const NAMES: ReadonlyMap<string, string> = new Map(ENGINES)
/** What calculates every strategy run; its receipt has them also when the run did not record them. */
const EVERY_RUN = ['finance-ml-lab', 'finance-strategy-lab', 'finance-backtest']
/** A run with no positions ran no rules and no backtest, whatever its worker recorded. */
const NEEDS_POSITIONS: ReadonlySet<string> = new Set(['finance-strategy-lab', 'finance-backtest'])

/** The engines a run's receipt lists: the ones of every run, then each other one this run recorded. */
export function receiptEngines(recorded: Readonly<Record<string, string | null>> | null, noPositions: boolean): readonly Readonly<{ id: string; name: string }>[] {
  const known = [...NAMES.keys()].filter((id) => EVERY_RUN.includes(id) || (recorded !== null && id in recorded))
  const others = Object.keys(recorded ?? {}).filter((id) => !NAMES.has(id))
  return [...known, ...others].filter((id) => !noPositions || !NEEDS_POSITIONS.has(id)).map((id) => ({ id, name: NAMES.get(id) ?? id }))
}

/** The setting key of the comparison's row for the engines (finance-backend `config_diff`, ENG-1567). */
const ENGINES_KEY = 'engines'
const ENTRY = /^(\S+) (?:not recorded|([0-9a-f]{7,40}))$/

export type ChangedEngine = Readonly<{ id: string; name: string; version: string | null }>

/**
 * One side of that row as a list: the engines that differ, by comma, each with the start of its
 * commit or "not recorded" (a null version). An engine this list does not know keeps its served
 * name. Null for any other row, and for a text of another shape: shown as served.
 */
export function changedEngines(key: string, value: string | null): readonly ChangedEngine[] | null {
  if (key !== ENGINES_KEY || value === null) return null
  const entries = value.split(', ').map((entry) => ENTRY.exec(entry))
  return entries.every((entry) => entry !== null)
    ? entries.map(([, id, version]) => ({ id, name: NAMES.get(id) ?? id, version: version ?? null }))
    : null
}

/** Said under the row's name: why a row that is no setting is there. */
export const enginesNote = (key: string): string | null => (key === ENGINES_KEY ? 'Can change the numbers on its own.' : null)
