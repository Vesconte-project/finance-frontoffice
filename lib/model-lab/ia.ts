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

/** The labels of the Lab's one tab row (decision 8: only collections with a backend). */
export const LAB_NAV = { theses: 'Theses', models: 'Models', review: 'Review' } as const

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
  newThesis: (params: Readonly<{ idea?: string }> = {}): string => `${LAB_BASE}/new${q({ idea: params.idea })}`,
  /** The composer for a new run of an existing thesis; `edit` makes a new version, `reuse` keeps a trained model. */
  newRun: (thesisId: string, params: Readonly<{ edit?: boolean; reuse?: string }> = {}): string =>
    `${LAB_BASE}/new${q({ thesis: thesisId, edit: params.edit ? '1' : null, reuse: params.reuse })}`,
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
 * `lib/platform-client.ts` lists them. Turning it off hides the Review tab and "Share with admins".
 */
export const ADMIN_REVIEW_SERVED: boolean = true

export type LabNavItem = Readonly<{ href: string; label: string; match: (path: string) => boolean }>

/**
 * The Lab's collections, the only items of its tab row (decision 8: only collections
 * with a backend): Theses, Models (B5.1), and Review for admins once it is served
 * (`ADMIN_REVIEW_SERVED`). Panels are not a collection yet, so no item is lit on them.
 * With fewer than two items the row does not render (`lib/choice.ts`).
 */
export function labNavItems(admin: boolean): readonly LabNavItem[] {
  const review = labHref.review()
  const panels = labHref.panels()
  const models = labHref.models()
  const theses: LabNavItem = {
    href: labHref.home(),
    label: LAB_NAV.theses,
    match: (p) => (p === LAB_BASE || p.startsWith(`${LAB_BASE}/`)) && !p.startsWith(review) && !p.startsWith(panels) && !p.startsWith(models),
  }
  const modelsItem: LabNavItem = { href: models, label: LAB_NAV.models, match: (p) => p === models || p.startsWith(`${models}/`) }
  return admin && ADMIN_REVIEW_SERVED
    ? [theses, modelsItem, { href: review, label: LAB_NAV.review, match: (p) => p.startsWith(review) }]
    : [theses, modelsItem]
}
