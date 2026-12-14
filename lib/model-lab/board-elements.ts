/*
 * The board elements each Lab page must draw (founder FV-36: an element whose data the
 * backend does not serve stays in its place at its final size as "Being built"; it is never
 * dropped and never shrunk into a small tag).
 *
 * Every element in this registry carries `data-board-element="<id>"` on the page, either on
 * its real content or on the `BeingBuilt` placeholder that stands in for it
 * (components/ui/BeingBuilt.tsx, `element` prop). Each element names its board size at every
 * checked width, or why that width's board leaves it out. `auditBoardElements` reads what a
 * rendered page holds and says which elements vanished (or miss a row), which are blank, which
 * are drawn smaller (or, as placeholders, larger) than their board, and which ids the page
 * draws that nobody registered. `e2e/model-lab-board-elements.spec.ts` runs it on each
 * page against the production build; `tests/model-lab-board-elements.test.ts` holds the audit.
 *
 * To extend it: add the page's elements here, mark each on the page with `boardElement(id)` or
 * `<BeingBuilt element={id}>`, and add the page to the spec. Plain data: server and client
 * components, tests and the e2e read the same list.
 */

/** The widths the guard checks, in CSS px: the board width, the phone board's, and one between (no board). */
export const BOARD_VIEWPORTS = { desktop: 1440, tablet: 820, phone: 390 } as const
export type BoardViewport = keyof typeof BOARD_VIEWPORTS

/** An element's size on its board, in CSS px; a side left out is not checked. */
export type BoardSize = Readonly<{ width?: number; height?: number }>
/** The board of this width does not draw the element: the reason names that board. */
export type BoardAbsence = Readonly<{ absent: string }>

/** How far a drawn element may differ from its board size: 10% either way for a placeholder, 10% under for content. */
export const SIZE_TOLERANCE = 0.1

/** The kinds of row a page marks (`data-thesis-row`, `data-run-row`, `data-feature-row`). */
export type BoardRowKind = 'thesis' | 'run' | 'feature'

/**
 * What serves an element (ENG-890 U5): a capabilities setting id, a platform route, a served field
 * (`lib/model-lab/composer-served.ts` names them), or `none` with the issue that will serve it.
 * `components/model-lab/composer/BoardSlot.tsx` draws "Being built" only when this link is absent
 * from the served payload; nothing else in the composer may draw it.
 */
export type ServedLink =
  | Readonly<{ setting: string }>
  | Readonly<{ route: string }>
  | Readonly<{ field: string }>
  | Readonly<{ none: string }>

/** What the platform serves for the page on screen: setting ids, routes and served fields. */
export type ServedPayload = Readonly<{ settings: ReadonlySet<string>; routes: ReadonlySet<string>; fields: ReadonlySet<string> }>

export function servedPayload(parts: Readonly<{ settings?: Iterable<string>; routes?: Iterable<string>; fields?: Iterable<string> }> = {}): ServedPayload {
  return { settings: new Set(parts.settings ?? []), routes: new Set(parts.routes ?? []), fields: new Set(parts.fields ?? []) }
}

/** The link is in the payload. A `none` link is never served. */
export function isServed(link: ServedLink, payload: ServedPayload): boolean {
  if ('setting' in link) return payload.settings.has(link.setting)
  if ('route' in link) return payload.routes.has(link.route)
  if ('field' in link) return payload.fields.has(link.field)
  return false
}

/** Parts of a composer element that nothing serves yet, with the issue that will serve them. */
export const UNSERVED_PARTS = {
  /** Composer4 Selected features: a feature's latest value (ENG-364 decision D9). */
  latestValue: { none: 'ENG-364 D9: latest value' },
  /** Composer4 Selected features: a feature's link to the move ahead (ENG-364). */
  featureLink: { none: 'ENG-364: link to the move ahead' },
} as const satisfies Readonly<Record<string, ServedLink>>

/** The choices an element can depend on (ENG-906): today the job's served `benchmark_role`. */
export type BoardChoices = Readonly<{ benchmarkRole?: string | null }>

export type BoardElement = Readonly<{
  /** `<page>.<element>`, the attribute's value. */
  id: string
  /** The element as the board names it. */
  name: string
  /** The round-3 board it comes from. */
  board: string
  /** `content`: fixed words and marks that need no data, so never a "Being built" placeholder. */
  drawn?: 'content'
  /** Drawn once in each row of this kind (`thesis`: each thesis row; `run`: each run row of a runs table); absent: at least once on the page. */
  each?: BoardRowKind
  /**
   * Set when the board draws one "Being built" block only while the data is missing, and the
   * served page draws it as parts that hold no single box (table cells, `part` in every row of
   * kind `each`). The audit counts those parts:
   * - no block: every row must draw parts, together at least the block's board width (less the
   *   tolerance), or the element is missing (no parts in a row) or wrong-size (too narrow);
   * - the block beside some parts (partly served): the block is checked at `partly`'s size, and
   *   every row must still draw its parts;
   * - the block alone: checked at the element's own size.
   */
  servedAs?: Readonly<{
    part: string
    each: BoardRowKind
    /** What the parts are, for the reader of the registry. */
    words: string
    /** The block's board size while some of its parts are served. */
    partly: Readonly<Partial<Record<BoardViewport, BoardSize>>>
  }>
  /** What serves it (ENG-890 U5). Every composer element has one, or is `drawn: 'content'`. */
  served?: ServedLink
  /**
   * Drawn only for some choices (ENG-906): the job's served `benchmark_role` must be one of these.
   * An audit told the draft's role leaves the element out when it is not; told nothing, it requires it.
   */
  only?: Readonly<{ benchmarkRole: readonly string[] }>
  /**
   * Every width, explicitly: its size there, or why that width's board leaves it out. No
   * element can vanish at a width by omission; the tablet width has no board, so an element
   * is drawn there unless a reason says otherwise.
   */
  at: Readonly<Record<BoardViewport, BoardSize | BoardAbsence>>
}>

export const BOARD_PAGES = ['home', 'run', 'checks', 'data', 'variants', 'compare', 'runs', 'models', 'panel-build', 'panel-today', 'ratings', 'catalogue', 'dossier', 'featuresets', 'composer-job', 'composer-stocks', 'composer-target', 'composer-features', 'composer-model', 'composer-rules', 'composer-review'] as const
export type BoardPage = (typeof BOARD_PAGES)[number]

/** Feature Lab boards are drawn at 1440 only: the narrower widths keep each element, full width, at the size it takes there. */
const FULL = (height: number) => ({ desktop: { width: 1312, height }, tablet: { height }, phone: { height } })

/** FV-35 (one screen plus one fold): on a phone the lens opens from one line, the composer's fold (components/model-lab/PhoneFold.tsx). */
const lensOnAPhone = (board: string) => `${board}: no phone board; on a phone the lens opens from one line`

/** Composer boards: "Prices to Nov 11, 2026" beside the title (the capabilities' or the resolution's `dataset.cutoff`). */
function PRICES_TO(page: BoardPage, board: string): BoardElement {
  return { id: `${page}.prices-to`, name: 'Prices to', board, served: { field: 'dataset' }, at: { desktop: { width: 180, height: 32 }, tablet: { width: 180, height: 32 }, phone: { width: 180, height: 32 } } }
}

/** FV-35 length: on a phone recent runs and kept models share one place, chosen with the segmented control; kept models is checked in e2e/model-lab-home.spec.ts. */
const KEPT_ON_HOME_PHONE = 'HomePhone: kept models is the second part of the rail switch, one tap away in place'
const NOT_ON_RUNS_PHONE = 'Runs: no phone board; a phone keeps date, run, value, kept and Open (FV-35 length)'

/** The same size at every width (a fixed cell or stamp). */
const everywhere = (size: BoardSize): Readonly<Record<BoardViewport, BoardSize>> => ({ desktop: size, tablet: size, phone: size })
/** A full-width block: its board width at 1440, its height at every width (it fills the column below). */
const block = (width: number, height: number, small: number = height): Readonly<Record<BoardViewport, BoardSize>> => ({ desktop: { width, height }, tablet: { height }, phone: { height: small } })

/*
 * Models unit: no phone board, and a phone page stays within 1700 px (FV-35), so a long page
 * shows one part at a time below the md width (`?part=`). The elements of the other parts are
 * checked part by part in e2e/model-lab-models-board.spec.ts.
 */
const MODELS_PHONE_SLOTS = 'ModelsPhone: live slots and how a model runs are their own part (`?part=plan`)'
const RATINGS_PHONE_AFTER = 'RatingsPhone: afterwards and luck are their own part (`?part=afterwards`)'
const RATINGS_PHONE_TIME = 'RatingsPhone: agreement and learned weights are their own part (`?part=time`)'

/* ---------- RESULTS unit: round-3 RunReport, RunReport-Checks, RunSet, Compare ---------- */

/** No phone board exists for the result pages: drawn at 390 px, stacked, and not size-checked there. */
const NO_PHONE = (board: string): BoardAbsence => ({ absent: `${board.replace(/-/g, '')}: no phone board; drawn stacked at 390 px` })
/** At 820 px the three columns stack: heights are the board's, widths follow the one column (a width-only element keeps its board width as a floor). */
const el = (id: string, name: string, board: string, desktop: BoardSize, tablet: BoardSize = desktop.height === undefined ? desktop : { height: desktop.height }): BoardElement => ({
  id, name, board, at: { desktop, tablet, phone: NO_PHONE(board) },
})

const RESULT_ELEMENTS: Readonly<Record<'run' | 'checks' | 'data' | 'variants' | 'compare', readonly BoardElement[]>> = {
  run: [
    el('run.headline', 'Ahead of benchmark', 'RunReport', { width: 784, height: 158 }),
    el('run.headline-bars', 'This run and SPY bars', 'RunReport', { width: 400, height: 48 }),
    el('run.return-chart', 'Return over time', 'RunReport', { width: 784, height: 376 }),
    el('run.card-worst-fall', 'Worst fall card', 'RunReport', { width: 251, height: 174 }),
    el('run.card-costs', 'Trades and costs card', 'RunReport', { width: 251, height: 174 }),
    el('run.card-checks', 'Checks card', 'RunReport', { width: 251, height: 174 }),
    el('run.rail', 'Runs of this thesis', 'RunReport', { width: 200 }),
    el('run.panel', 'This run', 'RunReport', { width: 280, height: 592 }),
  ],
  checks: [
    // Stacked at 820 px, it is as tall as its rows, no longer stretched to its neighbour's height.
    el('checks.stress', 'Under stress', 'RunReport-Checks', { width: 384, height: 425 }, { width: 384 }),
    el('checks.base-rate', 'Base rate', 'RunReport-Checks', { width: 320, height: 50 }),
    el('checks.hold-up', 'Does it hold up?', 'RunReport-Checks', { width: 384, height: 426 }),
    el('checks.luck', 'Could it be luck?', 'RunReport-Checks', { width: 384, height: 275 }),
    el('checks.hold-out', 'Hold-out', 'RunReport-Checks', { width: 384, height: 275 }),
    // C2 (FV-41): a run without a hold-out draws "No hold-out in this run" in the line's place, at its size.
    el('checks.holdout-timeline', 'Tested and sealed', 'RunReport-Checks', { width: 342, height: 40 }),
    el('checks.test-holdout', 'Test with hold-out', 'RunReport-Checks', { width: 156, height: 40 }),
  ],
  // FV-38: what the platform serves stays on the report. After FV-40 (C2) the leakage audit is an
  // evidence page under Checks (`?tab=checks&evidence=leak`) at full column width; the timing track
  // stands on Worst fall, which no board size covers. The sizes are the Checks board's column.
  data: [
    el('data.leakage-audit', 'Placebo and leakage', 'RunReport-Checks', { width: 784, height: 200 }),
  ],
  variants: [
    el('variants.kept-card', 'Kept variant', 'RunSet', { width: 784 }),
    el('variants.by-setting', 'By setting', 'RunSet', { width: 784 }),
    el('variants.scatter', 'Every variant', 'RunSet', { width: 384, height: 342 }),
    el('variants.setting-changed', 'What each setting changed', 'RunSet', { width: 384, height: 342 }),
    el('variants.pick-luck', 'Could the pick be luck?', 'RunSet', { width: 784, height: 112 }),
    el('variants.panel', 'This set', 'RunSet', { width: 280 }),
  ],
  compare: [
    el('compare.side-a', 'Run A', 'Compare', { width: 400, height: 77 }),
    el('compare.side-b', 'Run B', 'Compare', { width: 400, height: 77 }),
    el('compare.b-ahead', 'B ahead of A', 'Compare', { width: 486, height: 259 }),
    el('compare.gap-years', 'Gap each year', 'Compare', { width: 486, height: 259 }),
    el('compare.return-chart', 'Return over time', 'Compare', { width: 988, height: 312 }),
    el('compare.pick-two', 'Pick two runs', 'Compare', { width: 300 }),
  ],
}

export const BOARD_ELEMENTS: Readonly<Record<BoardPage, readonly BoardElement[]>> = {
  ...RESULT_ELEMENTS,
  home: [
    {
      id: 'home.run-strip', name: 'Per-thesis run strip', board: '1.1 · Lab home', each: 'thesis',
      at: { desktop: { width: 208, height: 28 }, tablet: { width: 208, height: 28 }, phone: { width: 150, height: 24 } },
    },
    {
      id: 'home.price-stamp', name: 'Price stamp', board: '1.1 · Lab home',
      at: { desktop: { width: 176, height: 24 }, tablet: { width: 176, height: 24 }, phone: { width: 176, height: 24 } },
    },
    {
      // The group's axis over the strip column: the measure's name and its ticks (Home 220 × 36; HomePhone the column's width).
      id: 'home.strip-axis', name: 'Strip axis', board: '1.1 · Lab home',
      at: { desktop: { width: 208, height: 34 }, tablet: { width: 208, height: 34 }, phone: { width: 150, height: 34 } },
    },
    {
      // The coins ring and the alerts bell, at the right end of the home's opening line (New leads it on the left). The board drew a 320 × 56 block with a track and
      // its words; the founder replaced it with a ring whose facts open on hover (FV, 2026-12-08), so the row is 44 high.
      id: 'home.coins', name: 'Coins and New thesis', board: '1.1 · Lab home',
      at: { desktop: { width: 44, height: 44 }, tablet: { width: 44, height: 44 }, phone: { width: 44, height: 44 } },
    },
    {
      // Heights follow the account's models and runs; the board's width is the rail's.
      id: 'home.kept-models', name: 'Kept models', board: '1.1 · Lab home',
      at: { desktop: { width: 320 }, tablet: { width: 320 }, phone: { absent: KEPT_ON_HOME_PHONE } },
    },
    {
      id: 'home.recent-runs', name: 'Recent runs by job', board: '1.1 · Lab home',
      at: { desktop: { width: 320 }, tablet: { width: 320 }, phone: { width: 340 } },
    },
    {
      id: 'home.start-by-job', name: 'Start by job', board: '1.1 · Lab home',
      at: { desktop: { width: 760, height: 150 }, tablet: { width: 700, height: 150 }, phone: { height: 150 } },
    },
  ],
  // Composer boards (round 3, Composer1..7): one page per step, at its `?step=` address. The step
  // body is 910 px wide at 1440, 714 at 820 and 324 at 390 (the frame's container and rail).
  'composer-job': [
    PRICES_TO('composer-job', 'Composer1 · Job'),
    {
      id: 'composer-job.job-decides', name: 'What the job decides', board: 'Composer1 · Job', served: { field: 'job.facts' },
      at: { desktop: { width: 910, height: 300 }, tablet: { width: 714, height: 300 }, phone: { width: 324, height: 300 } },
    },
    {
      id: 'composer-job.ideas', name: 'From a thesis', board: 'Composer1 · Job', drawn: 'content',
      at: { desktop: { width: 910, height: 36 }, tablet: { width: 714, height: 36 }, phone: { width: 324, height: 36 } },
    },
  ],
  'composer-stocks': [
    PRICES_TO('composer-stocks', 'Composer2 · Stocks'),
    {
      // Composer2 draws it beside "Stored with the run" at desktop width. Every state (empty, loading,
      // failed, Being built, the chart) takes the empty state's height, so nothing moves (ENG-889).
      id: 'composer-stocks.prices-on-file', name: 'Prices on file', board: 'Composer2 · Stocks', served: { field: 'resolved.price_spans' },
      at: { desktop: { width: 474, height: 222 }, tablet: { width: 714, height: 222 }, phone: { width: 324, height: 222 } },
    },
    {
      id: 'composer-stocks.stored-with-run', name: 'Stored with the run', board: 'Composer2 · Stocks', drawn: 'content',
      at: { desktop: { width: 412, height: 110 }, tablet: { width: 714, height: 110 }, phone: { width: 324, height: 110 } },
    },
  ],
  'composer-target': [
    PRICES_TO('composer-target', 'Composer3 · Target'),
    {
      id: 'composer-target.hit-means', name: 'Hit means', board: 'Composer3 · Target', drawn: 'content',
      at: { desktop: { width: 910, height: 60 }, tablet: { width: 714, height: 60 }, phone: { width: 324, height: 60 } },
    },
    {
      id: 'composer-target.classes', name: 'Classes', board: 'Composer3 · Target', served: { field: 'job.facts' },
      at: { desktop: { width: 443, height: 76 }, tablet: { width: 345, height: 97 }, phone: { width: 324, height: 97 } },
    },
    {
      // The served margin (ENG-890 U3). Drawn only where the job's benchmark sets the hit
      // (`benchmark_role` defines_target, Beat a benchmark), which is the default draft's job.
      id: 'composer-target.beats-by', name: 'Beats by at least', board: 'Composer3 · Target', served: { setting: 'margin' }, only: { benchmarkRole: ['defines_target'] },
      at: { desktop: { width: 443, height: 76 }, tablet: { width: 345, height: 97 }, phone: { width: 324, height: 97 } },
    },
    {
      id: 'composer-target.past-hit-rate', name: 'Past hit rate', board: 'Composer3 · Target', served: { none: 'ENG-364 item 5: stored hit counts per stock' },
      at: { desktop: { width: 910, height: 270 }, tablet: { width: 714, height: 270 }, phone: { width: 324, height: 270 } },
    },
  ],
  'composer-features': [
    PRICES_TO('composer-features', 'Composer4 · Features'),
    {
      id: 'composer-features.feature-sets', name: 'Start from a set', board: 'Composer4 · Features', served: { none: 'ENG-361: saved feature sets' },
      at: { desktop: { width: 910, height: 190 }, tablet: { width: 714, height: 190 }, phone: { width: 324, height: 190 } },
    },
    {
      // Being built at 210 px while the catalogue is not served; one bar per source once it is.
      id: 'composer-features.catalogue', name: 'Catalogue', board: 'Composer4 · Features', served: { field: 'features.catalogue' },
      at: { desktop: { width: 910, height: 210 }, tablet: { width: 714, height: 210 }, phone: { width: 324, height: 210 } },
    },
    {
      id: 'composer-features.selected-features', name: 'Selected features', board: 'Composer4 · Features', served: { field: 'features' },
      at: { desktop: { width: 910, height: 400 }, tablet: { width: 714, height: 400 }, phone: { width: 324, height: 400 } },
    },
  ],
  'composer-model': [
    PRICES_TO('composer-model', 'Composer5 · Model'),
    {
      // Served names, notes and tags; what each model does, its flexibility and its price stay Being built in each card.
      id: 'composer-model.model-cards', name: 'Model cards', board: 'Composer5 · Model', served: { setting: 'model' },
      at: { desktop: { width: 910, height: 280 }, tablet: { width: 714 }, phone: { width: 324 } },
    },
    {
      // B4.8, served: the preset and every hyperparameter of the chosen model, open (round 3).
      id: 'composer-model.settings', name: 'Model settings', board: 'Composer5 · Model', served: { route: 'settings' },
      at: { desktop: { width: 910 }, tablet: { width: 714 }, phone: { width: 324 } },
    },
    {
      id: 'composer-model.how-tested', name: 'How it is tested', board: 'Composer5 · Model', served: { setting: 'train' },
      at: { desktop: { width: 910, height: 90 }, tablet: { width: 714, height: 90 }, phone: { width: 324, height: 90 } },
    },
    {
      // Learns from, Tests on, Embargo, Features delayed by, Window (served); Sealed final year (round 3).
      id: 'composer-model.testing-fields', name: 'Testing fields', board: 'Composer5 · Model', served: { setting: 'train' },
      at: { desktop: { width: 910 }, tablet: { width: 714 }, phone: { width: 324 } },
    },
  ],
  'composer-rules': [
    PRICES_TO('composer-rules', 'Composer6 · Rules'),
    {
      // The chart scales with its width (ENG-365: the reader's own last run of the job); Being built at the desktop height on a platform without the route.
      id: 'composer-rules.rules-chart', name: 'Rules on confidence', board: 'Composer6 · Rules', served: { route: 'predictions' },
      at: { desktop: { width: 910, height: 300 }, tablet: { width: 714 }, phone: { width: 324 } },
    },
    {
      // Served: Direction, Size, Portfolio (How many to hold inside The best few), Split money, Maximum gross exposure, Market condition.
      id: 'composer-rules.positions', name: 'Positions', board: 'Composer6 · Rules', served: { setting: 'direction' },
      at: { desktop: { width: 910, height: 300 }, tablet: { width: 714 }, phone: { width: 324 } },
    },
  ],
  'composer-review': [
    PRICES_TO('composer-review', 'Composer7 · Review'),
    {
      id: 'composer-review.report-shows', name: 'Report shows', board: 'Composer7 · Review', served: { field: 'result_blocks' },
      at: { desktop: { width: 439, height: 60 }, tablet: { width: 714, height: 60 }, phone: { width: 324, height: 60 } },
    },
    {
      id: 'composer-review.round-trip', name: 'Round trip', board: 'Composer7 · Review', served: { setting: 'cost' },
      at: { desktop: { width: 439, height: 50 }, tablet: { width: 714, height: 50 }, phone: { width: 324, height: 50 } },
    },
    {
      // "This run makes N" is the quote's; the tries so far and where the run lands stay Being built in the lines.
      id: 'composer-review.run-context', name: 'Run context', board: 'Composer7 · Review', served: { field: 'thesis.context' },
      at: { desktop: { width: 439, height: 50 }, tablet: { width: 714, height: 50 }, phone: { width: 324, height: 50 } },
    },
  ],
  runs: [
    {
      id: 'runs.stats', name: 'Runs, theses and kept counts', board: '2 · Runs',
      at: { desktop: { width: 240, height: 20 }, tablet: { width: 240, height: 20 }, phone: { width: 240, height: 20 } },
    },
    {
      id: 'runs.price-stamp', name: 'Price stamp', board: '2 · Runs',
      at: { desktop: { width: 176, height: 24 }, tablet: { width: 176, height: 24 }, phone: { width: 176, height: 24 } },
    },
    {
      id: 'runs.jobs-not-open', name: 'Jobs not open', board: '2 · Runs',
      at: { desktop: { width: 110, height: 30 }, tablet: { width: 110, height: 30 }, phone: { absent: NOT_ON_RUNS_PHONE } },
    },
    {
      id: 'runs.group-by', name: 'Group by', board: '2 · Runs',
      at: { desktop: { width: 180, height: 36 }, tablet: { width: 180, height: 36 }, phone: { width: 180, height: 36 } },
    },
    {
      id: 'runs.axis', name: 'Strip axis', board: '2 · Runs',
      at: { desktop: { width: 130, height: 20 }, tablet: { width: 130, height: 20 }, phone: { absent: NOT_ON_RUNS_PHONE } },
    },
    {
      id: 'runs.measure', name: 'Points ahead column', board: '2 · Runs',
      at: { desktop: { width: 150, height: 16 }, tablet: { width: 150, height: 16 }, phone: { width: 80, height: 16 } },
    },
    {
      id: 'runs.strip', name: 'Run strip', board: '2 · Runs', each: 'run',
      at: { desktop: { width: 130, height: 20 }, tablet: { width: 130, height: 20 }, phone: { absent: NOT_ON_RUNS_PHONE } },
    },
    {
      id: 'runs.model', name: 'Model', board: '2 · Runs', each: 'run',
      at: { desktop: { width: 36, height: 16 }, tablet: { width: 36, height: 16 }, phone: { absent: NOT_ON_RUNS_PHONE } },
    },
    {
      id: 'runs.horizon', name: 'Horizon', board: '2 · Runs', each: 'run',
      at: { desktop: { width: 90, height: 16 }, tablet: { width: 90, height: 16 }, phone: { absent: NOT_ON_RUNS_PHONE } },
    },
    {
      // Grouped by thesis (the default): its mark and title, universe chip, "N runs · N kept", Show all and Compare.
      id: 'runs.group-head', name: 'Thesis group head', board: '2 · Runs',
      at: { desktop: { height: 28 }, tablet: { height: 28 }, phone: { height: 28 } },
    },
    {
      // Drawn once a run is picked: the guard picks two first.
      id: 'runs.pick-tray', name: 'Pick tray', board: '2 · Runs',
      at: { desktop: { height: 56 }, tablet: { height: 56 }, phone: { height: 56 } },
    },
  ],
  // Models unit (round-3 Models board). No phone board: each element keeps its height and fills the column.
  models: [
    { id: 'models.data-stamp', name: 'Data to', board: 'Models', at: everywhere({ width: 176, height: 24 }) },
    { id: 'models.live-slots', name: 'Live slots', board: 'Models', at: { ...block(576, 156), phone: { absent: MODELS_PHONE_SLOTS } } },
    { id: 'models.how-runs', name: 'How a model runs', board: 'Models', drawn: 'content', at: { ...block(576, 140), phone: { absent: MODELS_PHONE_SLOTS } } },
    { id: 'models.search', name: 'Search models or stocks', board: 'Models', drawn: 'content', at: { desktop: { width: 280, height: 36 }, tablet: { width: 280, height: 36 }, phone: { height: 36 } } },
    { id: 'models.result', name: 'Points ahead, after costs', board: 'Models', at: everywhere({ width: 300, height: 40 }) },
    // No 820 board: the four-column row narrows there, so only the cell's height is held.
    { id: 'models.today', name: 'Today', board: 'Models', at: { desktop: { width: 150, height: 40 }, tablet: { height: 40 }, phone: { width: 150, height: 40 } } },
    // The panel's status ("Draft" on the board, about 60 px): no panel is stored yet, so it is Being built in place, wide enough for its badge.
    { id: 'models.panel-status', name: 'Panel status', board: 'Models', at: everywhere({ width: 96, height: 22 }) },
    { id: 'models.panel-row', name: 'Panel row', board: 'Models', drawn: 'content', at: { desktop: { width: 1100, height: 50 }, tablet: { height: 50 }, phone: { height: 50 } } },
    { id: 'models.ratings', name: 'Our ratings', board: 'Models', drawn: 'content', at: { ...block(1100, 230), phone: { absent: 'ModelsPhone: our ratings are their own part (`?part=ratings`)' } } },
    // Gain-before-loss rows only (the board's second job; the fixtures' `lineup=board`).
    { id: 'models.outcomes', name: 'Wins and losses', board: 'Models', at: { desktop: { width: 300, height: 56 }, tablet: { height: 56 }, phone: { height: 56 } } },
  ],
  // Models unit (round-3 PanelBuild board).
  'panel-build': [
    { id: 'panel-build.status', name: 'Draft · never run', board: 'PanelBuild', at: everywhere({ width: 176, height: 24 }) },
    { id: 'panel-build.who-can-join', name: 'Who can join', board: 'PanelBuild', at: block(1200, 380) },
    { id: 'panel-build.members', name: 'Members', board: 'PanelBuild', drawn: 'content', at: { ...block(400, 400), phone: { absent: 'PanelPhone: members are their own part (`?part=members`)' } } },
    { id: 'panel-build.rule', name: 'Rule', board: 'PanelBuild', drawn: 'content', at: { ...block(700, 560), phone: { absent: 'PanelPhone: the rule is its own part (`?part=rule`)' } } },
  ],
  // Models unit (round-3 PanelToday board).
  'panel-today': [
    { id: 'panel-today.preview-stamp', name: 'Preview date', board: 'PanelToday', at: everywhere({ width: 176, height: 24 }) },
    { id: 'panel-today.today-preview', name: 'Today, as a preview', board: 'PanelToday', at: block(872, 440) },
    { id: 'panel-today.how-read', name: 'How it’s read', board: 'PanelToday', drawn: 'content', at: block(270, 250) },
    { id: 'panel-today.past-days', name: 'Member 1 on past days', board: 'PanelToday', at: { ...block(560, 290), phone: { absent: 'PanelPhone: past days are their own part (`?part=past`)' } } },
    { id: 'panel-today.before-live', name: 'Before it runs live', board: 'PanelToday', drawn: 'content', at: { ...block(560, 300), phone: { absent: 'PanelPhone: before it runs live is its own part (`?part=live`)' } } },
  ],
  // Models unit (round-3 RatingsVsModels board).
  ratings: [
    { id: 'ratings.data-stamp', name: 'Data to', board: 'RatingsVsModels', at: everywhere({ width: 176, height: 24 }) },
    { id: 'ratings.today-ranked', name: 'Today, ranked', board: 'RatingsVsModels', at: block(780, 320) },
    { id: 'ratings.how-reads', name: 'How each one reads', board: 'RatingsVsModels', drawn: 'content', at: block(300, 340) },
    { id: 'ratings.afterwards', name: 'Who was right afterwards', board: 'RatingsVsModels', at: { ...block(700, 280), phone: { absent: RATINGS_PHONE_AFTER } } },
    { id: 'ratings.luck', name: 'More than luck?', board: 'RatingsVsModels', at: { ...block(400, 220), phone: { absent: RATINGS_PHONE_AFTER } } },
    { id: 'ratings.agreement', name: 'Agreement over time', board: 'RatingsVsModels', at: { ...block(780, 220), phone: { absent: RATINGS_PHONE_TIME } } },
    { id: 'ratings.learned', name: 'Learn the weights', board: 'RatingsVsModels', at: { ...block(300, 230), phone: { absent: RATINGS_PHONE_TIME } } },
  ],
  // Feature Lab unit (round-3 FeaturesCatalogue, FeaturesDossier, FeaturesSets).
  catalogue: [
    { id: 'catalogue.count', name: 'Feature count', board: 'FeaturesCatalogue', drawn: 'content', at: { desktop: { height: 18 }, tablet: { height: 18 }, phone: { height: 18 } } },
    { id: 'catalogue.new-set', name: 'New set', board: 'FeaturesCatalogue', drawn: 'content', at: { desktop: { width: 84, height: 40 }, tablet: { width: 84, height: 40 }, phone: { width: 84, height: 40 } } },
    { id: 'catalogue.trust', name: 'Trust line', board: 'F0 board (ENG-575)', at: { desktop: { width: 1312, height: 86 }, tablet: { height: 86 }, phone: { height: 113 } } },
    { id: 'catalogue.filters', name: 'Filter row', board: 'F0 board (ENG-575)', drawn: 'content', at: { desktop: { width: 1270, height: 80 }, tablet: { height: 80 }, phone: { height: 80 } } },
    {
      id: 'catalogue.groups',
      name: 'Group rows, unserved',
      board: 'F0 board (ENG-575)',
      // Served (the label-free map), one row per look-alike group, each marked `catalogue.group-row`.
      servedAs: { part: 'catalogue.group-row', each: 'feature', words: 'one row per look-alike group of the label-free map', partly: {} },
      at: { desktop: { width: 1270, height: 480 }, tablet: { height: 480 }, phone: { height: 480 } },
    },
    { id: 'catalogue.table', name: 'Catalogue block', board: 'F0 board (ENG-575)', at: { desktop: { width: 1312, height: 200 }, tablet: { height: 200 }, phone: { height: 200 } } },
    { id: 'catalogue.footer', name: 'Market series, left out and prices read', board: 'F0 board (ENG-575)', at: { desktop: { width: 1270, height: 20 }, tablet: { height: 20 }, phone: { height: 20 } } },
  ],
  dossier: [
    { id: 'dossier.head', name: 'Family, source, definition and formula', board: 'FeaturesDossier', at: FULL(50) },
    { id: 'dossier.lens', name: 'Lens', board: 'FeaturesDossier', at: { ...FULL(93), phone: { absent: lensOnAPhone('FeaturesDossier') } } },
    { id: 'dossier.facts', name: 'Five headline facts', board: 'FeaturesDossier', at: { desktop: { width: 1312, height: 98 }, tablet: { height: 98 }, phone: { height: 98 } } },
    { id: 'dossier.signal', name: 'Signal block', board: 'FeaturesDossier', at: FULL(488) },
    { id: 'dossier.used-by', name: 'Used by', board: 'FeaturesDossier', at: { desktop: { width: 738, height: 304 }, tablet: { height: 304 }, phone: { height: 304 } } },
    { id: 'dossier.more', name: 'More sections', board: 'FeaturesDossier', drawn: 'content', at: { desktop: { width: 558, height: 304 }, tablet: { height: 304 }, phone: { absent: 'FeaturesDossier: no phone board; on a phone the sections still to come open from one line' } } },
  ],
  featuresets: [
    // Its height follows the served sets (three today, five on the board): only its width is the board's.
    { id: 'featuresets.table', name: 'Sets table', board: 'FeaturesSets', at: { desktop: { width: 1312 }, tablet: { height: 250 }, phone: { height: 300 } } },
    { id: 'featuresets.search', name: 'Search sets', board: 'FeaturesSets', drawn: 'content', at: { desktop: { width: 240, height: 36 }, tablet: { width: 240, height: 36 }, phone: { height: 36 } } },
    { id: 'featuresets.whose', name: 'All, Mine, Shared', board: 'FeaturesSets', at: { desktop: { width: 185, height: 40 }, tablet: { width: 185, height: 40 }, phone: { width: 185, height: 40 } } },
    { id: 'featuresets.set', name: 'Set A', board: 'FeaturesSets', at: { desktop: { width: 420, height: 458 }, tablet: { height: 360 }, phone: { height: 340 } } },
    { id: 'featuresets.compare', name: 'Compare sets', board: 'FeaturesSets', at: { desktop: { width: 876, height: 458 }, tablet: { height: 458 }, phone: { height: 458 } } },
  ],
}

/** The elements of `page` the board of `viewport` draws, each with its size there. */
export function requiredAt(page: BoardPage, viewport: BoardViewport, choices: BoardChoices = {}): ReadonlyArray<BoardElement & { size: BoardSize }> {
  return (BOARD_ELEMENTS[page] ?? []).flatMap((e) => {
    const at = e.at[viewport]
    if ('absent' in at) return []
    // ENG-906: an element drawn only for some jobs is not required when the draft's role is known and not one of them.
    const role = choices.benchmarkRole
    if (e.only && role !== undefined && (role === null || !e.only.benchmarkRole.includes(role))) return []
    return [{ ...e, size: at }]
  })
}

/** The element's served link, or null when it has none (or no such element). */
export function servedLinkOf(id: string): ServedLink | null {
  for (const page of BOARD_PAGES) {
    const element = BOARD_ELEMENTS[page]?.find((e) => e.id === id)
    if (element) return element.served ?? null
  }
  return null
}

/** The attribute that marks an element's real content: `<section {...boardElement('home.start-by-job')}>`. */
export function boardElement(id: string): Readonly<{ 'data-board-element': string }> {
  return { 'data-board-element': id }
}

/** One node the page drew with `data-board-element`, as the browser sees it. */
export type FoundElement = Readonly<{
  id: string
  /** It is a `BeingBuilt` placeholder (`data-being-built`). */
  beingBuilt: boolean
  /** Its visible text, trimmed. */
  text: string
  /** It holds a drawing (svg or canvas). */
  drawing: boolean
  /** Its box, in CSS px. */
  width: number
  height: number
  /** The row it sits in (`data-thesis-row`, else `data-feature-row`), or null outside any row. */
  row: string | null
  /** The run row it sits in (`data-run-row`), or null; absent where no runs table is checked. */
  runRow?: string | null
}>

export type BoardAudit = Readonly<{
  /** Registered elements the page did not draw, or did not draw exactly once in every row. */
  missing: readonly string[]
  /** Drawn, but neither a placeholder nor holding any text or drawing, or with no box. */
  blank: readonly string[]
  /** Drawn at a size off its board: content smaller, or a placeholder smaller or larger, beyond the tolerance. */
  wrongSize: readonly string[]
  /** Ids on the page that are not in the registry for it. */
  unknown: readonly string[]
  /** Elements registered as content but drawn as a "Being built" placeholder. */
  placeholder: readonly string[]
  /** How many registered elements were checked; never zero. */
  checked: number
  /** Per element: how it was drawn. */
  states: Readonly<Record<string, 'content' | 'being-built' | 'mixed' | 'missing' | 'served-as-parts'>>
  /** One line per failure, for the test's message. */
  notes: readonly string[]
}>

function sizeOff(node: FoundElement, size: BoardSize): string | null {
  for (const side of ['width', 'height'] as const) {
    const want = size[side]
    if (want === undefined) continue
    const got = node[side]
    if (got < want * (1 - SIZE_TOLERANCE)) return `${side} ${Math.round(got)} under ${want}`
    if (node.beingBuilt && got > want * (1 + SIZE_TOLERANCE)) return `${side} ${Math.round(got)} over ${want}`
  }
  return null
}

/**
 * Checks a rendered page against its registry at one width. `rows` names the rows of each kind
 * on the page (`{ thesis: ['t1', 't2'] }`): an element drawn `each` row must sit exactly once in
 * every one of them. Every element the width's board draws must be there at its board size,
 * within `SIZE_TOLERANCE`. Throws when nothing is registered there: an audit of nothing is not a pass.
 */
export function auditBoardElements(
  page: BoardPage,
  found: readonly FoundElement[],
  rows: Readonly<Partial<Record<BoardRowKind, readonly string[]>>> = {},
  viewport: BoardViewport = 'desktop',
  choices: BoardChoices = {},
): BoardAudit {
  const registry = requiredAt(page, viewport, choices)
  if (registry.length === 0) throw new Error(`No board elements registered for ${page} at ${viewport}`)
  const known = new Set((BOARD_ELEMENTS[page] ?? []).flatMap((e) => (e.servedAs ? [e.id, e.servedAs.part] : [e.id])))
  const missing: string[] = []
  const blank: string[] = []
  const wrongSize: string[] = []
  const placeholder: string[] = []
  const notes: string[] = []
  const states: Record<string, BoardAudit['states'][string]> = {}
  for (const element of registry) {
    const nodes = found.filter((f) => f.id === element.id)
    if (element.each) {
      const ids = rows[element.each]
      if (ids === undefined) throw new Error(`${element.id} is drawn once per ${element.each}; pass rows.${element.each}`)
      const rowOf = (n: FoundElement) => (element.each === 'run' ? n.runRow ?? null : n.row)
      const off = ids.filter((row) => nodes.filter((n) => rowOf(n) === row).length !== 1)
      const stray = nodes.filter((n) => rowOf(n) === null || !ids.includes(rowOf(n) as string)).length
      if (off.length || stray) {
        missing.push(element.id)
        notes.push(`${element.id}: not once in ${off.length} of ${ids.length} rows${stray ? `, ${stray} outside a row` : ''}`)
      }
    } else if (nodes.length === 0 && !element.servedAs) {
      missing.push(element.id)
      notes.push(`${element.id}: not drawn`)
    }
    let size: BoardSize = element.size
    let servedAsParts = false
    if (element.servedAs) {
      const { part, each, partly } = element.servedAs
      const ids = rows[each]
      if (ids === undefined) throw new Error(`${element.id} is served as ${part} in each ${each} row; pass rows.${each}`)
      const parts = found.filter((f) => f.id === part)
      const perRow = ids.map((row) => parts.filter((p) => p.row === row))
      const bare = perRow.filter((list) => list.length === 0).length
      const stray = parts.filter((p) => p.row === null || !ids.includes(p.row)).length
      if (nodes.length === 0) {
        if (ids.length === 0 || bare > 0 || stray > 0) {
          missing.push(element.id)
          notes.push(`${element.id}: not drawn, and its parts (${part}) missing in ${ids.length === 0 ? 'every row (no rows)' : `${bare} of ${ids.length} rows`}${stray ? `, ${stray} outside a row` : ''}`)
        } else {
          servedAsParts = true
          const width = element.size.width
          const narrow = width ? perRow.filter((list) => list.reduce((w, p) => w + p.width, 0) < width * (1 - SIZE_TOLERANCE)).length : 0
          if (narrow) {
            wrongSize.push(element.id)
            notes.push(`${element.id}: its parts narrower than ${width} px in ${narrow} of ${ids.length} rows at ${viewport}`)
          }
        }
      } else if (parts.length > 0) {
        const at = partly[viewport]
        if (!at) throw new Error(`${element.id}: no partly-served size at ${viewport}`)
        size = at
        if (bare > 0 || stray > 0) {
          missing.push(element.id)
          notes.push(`${element.id}: partly served, but its parts missing in ${bare} of ${ids.length} rows${stray ? `, ${stray} outside a row` : ''}`)
        }
      }
    }
    for (const node of nodes) {
      if (node.width <= 0 || node.height <= 0 || (!node.beingBuilt && !node.text && !node.drawing)) {
        blank.push(element.id)
        continue
      }
      const off = sizeOff(node, size)
      if (off) {
        wrongSize.push(element.id)
        notes.push(`${element.id}: ${off} at ${viewport}`)
      }
    }
    const built = nodes.filter((n) => n.beingBuilt).length
    if (element.drawn === 'content' && built > 0) {
      placeholder.push(element.id)
      notes.push(`${element.id}: drawn as Being built, but it needs no data`)
    }
    states[element.id] = nodes.length === 0 ? (servedAsParts ? 'served-as-parts' : 'missing') : built === 0 ? 'content' : built === nodes.length ? 'being-built' : 'mixed'
  }
  const unknown = [...new Set(found.map((f) => f.id).filter((id) => id.startsWith(`${page}.`) && !known.has(id)))]
  return { missing, blank: [...new Set(blank)], wrongSize: [...new Set(wrongSize)], unknown, placeholder, checked: registry.length, states, notes }
}
