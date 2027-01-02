/**
 * The Model Lab's information architecture in one place: where the Lab lives, where
 * alerts live, and the nouns the screens use. Every link, redirect, nav item and
 * page title reads these. Both names were chosen on 2026-12-02 (orchestrator call on
 * the founder's delegation, plan section 6) and stay one edit away:
 *
 * - `LAB_BASE`: the recommended `/lab`. `/models/*` redirects to it permanently (308,
 *   next.config.ts) since the orchestrator made the rename final on 2026-12-02.
 *   Reverting to `/models` means changing this constant and renaming the
 *   `app/(app)/lab` folder back; Next.js routes are folders, so the folder is the
 *   one other place the base is written. Browsers cache a 308, so a revert would
 *   also need the old addresses served again from `/lab`.
 * - `RUN`: the recommended noun "run" for one execution of a thesis. "Test" stays a
 *   verb on buttons and titles only ("Test again", "Test thesis", "Test a new thesis").
 *   The composer says "Your run" and "Start run".
 *
 * Alerts are a site place, not a Lab place: the inbox is `ALERTS_PATH`, reached from
 * the account menu.
 *
 * The way into every Lab place, with no Lab-wide row that lists them (FV-32, round-3
 * HomeMap): the account menu opens the Lab home; the home links to Runs, New thesis, the
 * Feature Lab, Models and, for admins, Review (the header does not know the Lab role); the
 * composer's Features step also opens the Feature Lab. Every page leads back to the home
 * through its "Model Lab" eyebrow or breadcrumb (`LabPath`). `e2e/model-lab-home.spec.ts`
 * follows each link.
 */

export const LAB_BASE = '/lab'
/** Where the Lab lived before the rename; every address under it redirects. */
export const LEGACY_LAB_BASE = '/models'
export const ALERTS_PATH = '/alerts'

/** One execution of a thesis. Change these words here, and only here. */
export const RUN = { one: 'run', many: 'runs', title: 'Run', titleMany: 'Runs' } as const

/**
 * The Lab's place names (round-3 HomeMap: Lab home · Runs · New thesis · Feature Lab ·
 * Models; Review for admins), as page titles and breadcrumb steps; there is no row listing them
 * (FV-32). `theses` names the thesis list on the home.
 */
export const LAB_NAV = {
  home: 'Lab home',
  runs: 'Runs',
  newThesis: 'New thesis',
  features: 'Feature Lab',
  models: 'Models',
  forecasts: 'Forecasts and what came',
  bringIn: 'Bring in',
  review: 'Review',
  theses: 'Theses',
} as const

export const LAB_TITLE = 'Model Lab'

const q = (params: Record<string, string | null | undefined>): string => {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) if (value) search.set(key, value)
  const text = search.toString()
  return text ? `?${text}` : ''
}

export const labHref = {
  home: (): string => LAB_BASE,
  /** The page to ask. `start`: one of its starters. `from`: the test it begins from, to try again. */
  ask: (params: Readonly<{ start?: string; from?: string; version?: number }> = {}): string => `${LAB_BASE}/new${q({ start: params.start, from: params.from, version: params.version ? String(params.version) : null })}`,
  question: (id: string): string => `${LAB_BASE}/questions/${id}`,
  /** One version of a question's run. */
  answer: (testId: string, version?: number | null, part?: string): string => `${LAB_BASE}/runs/${testId}${q({ version: version ? String(version) : null })}${part ? `#${part}` : ''}`,
  compareAnswers: (...sides: readonly Readonly<{ testId: string; version?: number | null }>[]): string => `${LAB_BASE}/compare${q({ answers: sides.map((s) => (s.version ? `${s.testId}:${s.version}` : s.testId)).join(',') })}`,
  /** The composer for a new thesis with money. */
  /** `job`: the composer opens on that job (a capability job id), when it is one a draft can say. */
  newThesis: (params: Readonly<{ idea?: string; job?: string }> = {}): string => `${LAB_BASE}/new/money${q({ idea: params.idea, job: params.job })}`,
  /**
   * The composer for a new run of an existing thesis, filled with every setting of a run of it: the
   * run named in `again`, else the thesis's newest. `edit` makes a new version, `reuse` keeps a trained model.
   */
  newRun: (thesisId: string, params: Readonly<{ again?: string | null; edit?: boolean; reuse?: string }> = {}): string =>
    `${LAB_BASE}/new/money${q({ thesis: thesisId, again: params.again, edit: params.edit ? '1' : null, reuse: params.reuse })}`,
  /** Every run, of a question or with money, in one list. `money`: only those with money, with the columns that they alone have. */
  runs: (kind?: 'money'): string => `${LAB_BASE}/runs${q({ kind })}`,
  /** The Feature Lab: the catalogue, a feature's dossier, sets (FO-8). */
  features: (): string => `${LAB_BASE}/features`,
  /** One feature's dossier, by its served column name (FO-8). */
  feature: (id: string): string => `${LAB_BASE}/features/${encodeURIComponent(id)}`,
  /** The sets the composer offers today (FO-8). */
  featureSets: (): string => `${LAB_BASE}/features/sets`,
  thesis: (id: string, anchor?: 'runs'): string => `${LAB_BASE}/theses/${id}${anchor ? `#${anchor}` : ''}`,
  /** One run: its progress while it runs, its results once it has them. */
  run: (id: string): string => `${LAB_BASE}/runs/${id}`,
  /** One variant of a set, in the eight blocks of a run (`v007`). */
  variant: (id: string, variantId: string): string => `${LAB_BASE}/runs/${id}${q({ variant: variantId })}`,
  /** Compare runs: `runs=<id>[:v003],<id>[:v001]`; with one side, the page asks for the other. */
  compare: (...sides: readonly Readonly<{ testId: string; variantId?: string | null }>[]): string =>
    `${LAB_BASE}/compare${q({ runs: sides.map((s) => (s.variantId ? `${s.testId}:${s.variantId}` : s.testId)).join(',') })}`,
  /** The viewer's models: every variant they kept (B5.1). */
  models: (): string => `${LAB_BASE}/models`,
  /** Our ratings beside one beat-a-benchmark model (round-3 RatingsVsModels). */
  ratingsVsModels: (params: Readonly<{ model?: string }> = {}): string => `${LAB_BASE}/models/ratings${q({ model: params.model })}`,
  /** Build a panel from member 1 (round-3 PanelBuild); `view=today` is its preview (PanelToday). */
  panelBuild: (model: string, view?: 'today'): string => `${LAB_BASE}/models/panel${q({ model, view })}`,
  /** One model's card, `<test id>-vNNN`; the owner proposes it to Vesconte from here. */
  model: (id: string): string => `${LAB_BASE}/models/${id}`,
  /** A model that forecasts before the fact, by its id. The address is the one of every model. */
  keptModel: (id: string): string => `${LAB_BASE}/models/${id}`,
  /** Bring in the forecasts of a model made outside. */
  bringIn: (): string => `${LAB_BASE}/models/bring-in`,
  /** Every forecast made before the fact, and what came. */
  forecasts: (): string => `${LAB_BASE}/forecasts`,
  review: (): string => `${LAB_BASE}/review`,
  /** One candidate for admins to review, read-only. */
  candidate: (id: string): string => `${LAB_BASE}/review/${id}`,
} as const

/**
 * Old Lab addresses and where they now open. Permanent (308, query string kept) since
 * `/lab` became final on 2026-12-02; they were temporary (307) while it could change.
 * Order matters: the first match wins.
 */
export const LAB_REDIRECTS: readonly Readonly<{ source: string; destination: string; permanent: true }>[] = [
  { source: `${LEGACY_LAB_BASE}/alerts`, destination: ALERTS_PATH, permanent: true },
  { source: `${LEGACY_LAB_BASE}/tests/:id`, destination: `${LAB_BASE}/runs/:id`, permanent: true },
  { source: `${LEGACY_LAB_BASE}/admin`, destination: `${LAB_BASE}/review`, permanent: true },
  // Compare of theses is gone (plan section 4): runs are compared, theses are not.
  { source: `${LEGACY_LAB_BASE}/compare`, destination: LAB_BASE, permanent: true },
  // The saved panels' pages are gone: no panel could ever be saved. The panel of round 3 opens from a kept model.
  { source: `${LEGACY_LAB_BASE}/panels/:path*`, destination: `${LAB_BASE}/models/panel`, permanent: true },
  { source: `${LAB_BASE}/panels/:path*`, destination: `${LAB_BASE}/models/panel`, permanent: true },
  // With the base reverted to the legacy one these two would loop, so they drop out.
  ...((LAB_BASE as string) === LEGACY_LAB_BASE
    ? []
    : [
        { source: LEGACY_LAB_BASE, destination: LAB_BASE, permanent: true as const },
        { source: `${LEGACY_LAB_BASE}/:path*`, destination: `${LAB_BASE}/:path*`, permanent: true as const },
      ]),
]
