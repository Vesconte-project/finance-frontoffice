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
 * the account menu, and the Lab only links into it, filtered.
 */

export const LAB_BASE = '/lab'
/** Where the Lab lived before the rename; every address under it redirects. */
export const LEGACY_LAB_BASE = '/models'
export const ALERTS_PATH = '/alerts'

/** One execution of a thesis. Change these words here, and only here. */
export const RUN = { one: 'run', many: 'runs', title: 'Run', titleMany: 'Runs' } as const

export const runCount = (n: number): string => `${n} ${n === 1 ? RUN.one : RUN.many}`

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
  /** The composer for a new thesis. */
  /** `job`: the composer opens on that job (a capability job id), when it is one a draft can say. */
  newThesis: (params: Readonly<{ idea?: string; job?: string }> = {}): string => `${LAB_BASE}/new${q({ idea: params.idea, job: params.job })}`,
  /** The composer for a new run of an existing thesis; `edit` makes a new version, `reuse` keeps a trained model. */
  newRun: (thesisId: string, params: Readonly<{ edit?: boolean; reuse?: string }> = {}): string =>
    `${LAB_BASE}/new${q({ thesis: thesisId, edit: params.edit ? '1' : null, reuse: params.reuse })}`,
  /** "Test again" from a run (BE-41): the composer filled with every setting that run used, to train again. */
  testAgain: (testId: string): string => `${LAB_BASE}/new${q({ again: testId })}`,
  /** Every run, one job at a time (FO-5 fills it). */
  runs: (): string => `${LAB_BASE}/runs`,
  /** The Feature Lab: the catalogue, a feature's dossier, sets (FO-8). */
  features: (): string => `${LAB_BASE}/features`,
  /** One feature's dossier, by its served column name (FO-8). */
  feature: (id: string): string => `${LAB_BASE}/features/${encodeURIComponent(id)}`,
  /** The sets the composer offers today (FO-8). */
  featureSets: (): string => `${LAB_BASE}/features/sets`,
  thesis: (id: string, anchor?: 'runs' | 'notes' | 'schedule'): string => `${LAB_BASE}/theses/${id}${anchor ? `#${anchor}` : ''}`,
  /** One run: its progress while it runs, its results once it has them. */
  run: (id: string): string => `${LAB_BASE}/runs/${id}`,
  /** One variant of a set, in the eight blocks of a run (`v007`). */
  variant: (id: string, variantId: string): string => `${LAB_BASE}/runs/${id}${q({ variant: variantId })}`,
  /** Compare runs: `runs=<id>[:v003],<id>[:v001]`; with one side, the page asks for the other. */
  compare: (...sides: readonly Readonly<{ testId: string; variantId?: string | null }>[]): string =>
    `${LAB_BASE}/compare${q({ runs: sides.map((s) => (s.variantId ? `${s.testId}:${s.variantId}` : s.testId)).join(',') })}`,
  panels: (): string => `${LAB_BASE}/panels`,
  newPanel: (): string => `${LAB_BASE}/panels/new`,
  panel: (id: string, anchor?: 'schedule'): string => `${LAB_BASE}/panels/${id}${anchor ? `#${anchor}` : ''}`,
  /** The viewer's models: every variant they kept (B5.1). */
  models: (): string => `${LAB_BASE}/models`,
  /** Our ratings beside one beat-a-benchmark model (round-3 RatingsVsModels). */
  ratingsVsModels: (params: Readonly<{ model?: string }> = {}): string => `${LAB_BASE}/models/ratings${q({ model: params.model })}`,
  /** Build a panel from member 1 (round-3 PanelBuild); `view=today` is its preview (PanelToday). */
  panelBuild: (model: string, view?: 'today'): string => `${LAB_BASE}/models/panel${q({ model, view })}`,
  /** One model's card, `<test id>-vNNN`; the owner proposes it to Vesconte from here. */
  model: (id: string): string => `${LAB_BASE}/models/${id}`,
  review: (): string => `${LAB_BASE}/review`,
  /** One candidate for admins to review, read-only. */
  candidate: (id: string): string => `${LAB_BASE}/review/${id}`,
} as const

/** The site inbox, optionally filtered to one thesis or panel, or to what is unread. */
export const alertsHref = (filter: Readonly<{ source?: Readonly<{ kind: 'thesis' | 'panel'; id: string }>; unread?: boolean }> = {}): string =>
  `${ALERTS_PATH}${q({ source: filter.source ? `${filter.source.kind}:${filter.source.id}` : null, show: filter.unread ? 'unread' : null })}`

/** True on every page of the Lab, whatever its base. */
export const inLab = (path: string): boolean => path === LAB_BASE || path.startsWith(`${LAB_BASE}/`)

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
  // With the base reverted to the legacy one these two would loop, so they drop out.
  ...((LAB_BASE as string) === LEGACY_LAB_BASE
    ? []
    : [
        { source: LEGACY_LAB_BASE, destination: LAB_BASE, permanent: true as const },
        { source: `${LEGACY_LAB_BASE}/:path*`, destination: `${LAB_BASE}/:path*`, permanent: true as const },
      ]),
]

/**
 * Whether the platform serves the admin review routes (`/model-lab/admin/shared`,
 * `/model-lab/admin/candidates` and `/admin/candidates/{id}`). On since F5.1: finance-backend
 * #178 (B5.1, B5.2) and #187 (the owner proposes, with consent) serve them, and
 * `lib/platform-client.ts` lists them. Turning it off hides the Review link and "Share with admins".
 */
export const ADMIN_REVIEW_SERVED: boolean = true

export type LabPlace = 'home' | 'runs' | 'newThesis' | 'features' | 'models' | 'review'

/**
 * Which Lab places have a built surface. Only built places get a way in (`labEntries`; every
 * link leads somewhere, no dead ends); the unit that builds each surface flips its flag
 * here. Runs (FO-5) is built: one job's runs from the run index, and while the platform
 * answers 404 for that index the page says "Not yet" with its state. The Feature
 * Lab (FO-8) is built: Catalogue, Dossier and Sets, read-only, from the capabilities payload. Review is further gated by `ADMIN_REVIEW_SERVED` and the admin role.
 */
export const PLACE_BUILT: Readonly<Record<LabPlace, boolean>> = {
  home: true,
  runs: true,
  newThesis: true,
  features: true,
  models: true,
  review: true,
}

/** Where a reader finds the way into each Lab place. */
export type LabEntryFrom = 'header' | 'lab-home' | 'composer'

/** `from`: every place that links to it, the first being the one the boards draw first. */
export type LabEntry = Readonly<{ place: LabPlace; href: string; from: readonly LabEntryFrom[]; adminOnly?: true }>

/**
 * The way into every Lab place, now that no Lab-wide row lists them (FV-32, round-3 HomeMap):
 * the site header's account menu opens the Lab home ("Model Lab"); the home links to Runs (each
 * job group and "Runs · n"), New thesis and the Feature Lab (its title row from 640 px; HomeMap lists the
 * Feature Lab among the home's destinations) and Models (under Kept models, whether or not the
 * models read), and for admins to Review (the header does not know the Lab role, so the home
 * carries it); the composer's Features step also opens the Feature Lab. Every page leads back
 * to the home through its "Model Lab" eyebrow or breadcrumb. A page below a place leads back through its
 * breadcrumb (`LabPath`). `e2e/model-lab-home.spec.ts` follows each link; only built places
 * (`PLACE_BUILT`) are listed.
 */
export function labEntries(admin: boolean): readonly LabEntry[] {
  const all: LabEntry[] = [
    { place: 'home', href: labHref.home(), from: ['header'] },
    { place: 'runs', href: labHref.runs(), from: ['lab-home'] },
    { place: 'newThesis', href: labHref.newThesis(), from: ['lab-home'] },
    { place: 'models', href: labHref.models(), from: ['lab-home'] },
    { place: 'features', href: labHref.features(), from: ['lab-home', 'composer'] },
  ]
  if (admin && ADMIN_REVIEW_SERVED) all.push({ place: 'review', href: labHref.review(), from: ['lab-home'], adminOnly: true })
  return all.filter((entry) => PLACE_BUILT[entry.place])
}
