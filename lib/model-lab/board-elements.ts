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
  each?: 'thesis' | 'run'
  /**
   * Every width, explicitly: its size there, or why that width's board leaves it out. No
   * element can vanish at a width by omission; the tablet width has no board, so an element
   * is drawn there unless a reason says otherwise.
   */
  at: Readonly<Record<BoardViewport, BoardSize | BoardAbsence>>
}>

export const BOARD_PAGES = ['home', 'runs', 'models', 'panel-build', 'panel-today', 'ratings'] as const
export type BoardPage = (typeof BOARD_PAGES)[number]

const NOT_ON_HOME_PHONE = 'HomePhone: one column of theses, recent runs and kept models, without it'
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

export const BOARD_ELEMENTS: Readonly<Record<BoardPage, readonly BoardElement[]>> = {
  home: [
    {
      id: 'home.run-strip', name: 'Per-thesis run strip', board: '1.1 · Lab home', each: 'thesis',
      at: { desktop: { width: 208, height: 28 }, tablet: { width: 208, height: 28 }, phone: { width: 150, height: 24 } },
    },
    {
      // The key's words and marks need no data: drawn as content (FV-37 keeps "Being built" for unserved data).
      id: 'home.legend', name: 'Legend', board: '1.1 · Lab home', drawn: 'content',
      at: { desktop: { width: 310, height: 24 }, tablet: { width: 310, height: 24 }, phone: { width: 160, height: 24 } },
    },
    {
      id: 'home.price-stamp', name: 'Price stamp', board: '1.1 · Lab home',
      at: { desktop: { width: 176, height: 24 }, tablet: { width: 176, height: 24 }, phone: { width: 176, height: 24 } },
    },
    {
      // A rail card beside the theses on the board; under them, full width, where the rail stacks.
      id: 'home.worth-comparing', name: 'Worth comparing', board: '1.1 · Lab home',
      at: { desktop: { width: 320, height: 330 }, tablet: { height: 330 }, phone: { absent: NOT_ON_HOME_PHONE } },
    },
    {
      // The group's axis over the strip column: the measure's name and its ticks (Home 220 × 36; HomePhone the column's width).
      id: 'home.strip-axis', name: 'Strip axis', board: '1.1 · Lab home',
      at: { desktop: { width: 208, height: 34 }, tablet: { width: 208, height: 34 }, phone: { width: 150, height: 34 } },
    },
    {
      // The coins block and New thesis atop the rail (Home); full width under the counts on a phone (HomePhone).
      id: 'home.coins', name: 'Coins and New thesis', board: '1.1 · Lab home',
      at: { desktop: { width: 320, height: 56 }, tablet: { width: 320, height: 56 }, phone: { width: 340, height: 56 } },
    },
    {
      // Heights follow the account's models and runs; the board's width is the rail's.
      id: 'home.kept-models', name: 'Kept models', board: '1.1 · Lab home',
      at: { desktop: { width: 320 }, tablet: { width: 320 }, phone: { width: 340 } },
    },
    {
      id: 'home.recent-runs', name: 'Recent runs by job', board: '1.1 · Lab home',
      at: { desktop: { width: 320 }, tablet: { width: 320 }, phone: { width: 340 } },
    },
    {
      id: 'home.start-by-job', name: 'Start by job', board: '1.1 · Lab home',
      at: { desktop: { width: 1100, height: 150 }, tablet: { width: 700, height: 150 }, phone: { absent: NOT_ON_HOME_PHONE } },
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
}

/** The elements of `page` the board of `viewport` draws, each with its size there. */
export function requiredAt(page: BoardPage, viewport: BoardViewport): ReadonlyArray<BoardElement & { size: BoardSize }> {
  return (BOARD_ELEMENTS[page] ?? []).flatMap((e) => {
    const at = e.at[viewport]
    return 'absent' in at ? [] : [{ ...e, size: at }]
  })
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
  /** The row it sits in (`data-thesis-row`), or null outside any row. */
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
  states: Readonly<Record<string, 'content' | 'being-built' | 'mixed' | 'missing'>>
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
  rows: Readonly<Partial<Record<NonNullable<BoardElement['each']>, readonly string[]>>> = {},
  viewport: BoardViewport = 'desktop',
): BoardAudit {
  const registry = requiredAt(page, viewport)
  if (registry.length === 0) throw new Error(`No board elements registered for ${page} at ${viewport}`)
  const known = new Set((BOARD_ELEMENTS[page] ?? []).map((e) => e.id))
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
    } else if (nodes.length === 0) {
      missing.push(element.id)
      notes.push(`${element.id}: not drawn`)
    }
    for (const node of nodes) {
      if (node.width <= 0 || node.height <= 0 || (!node.beingBuilt && !node.text && !node.drawing)) {
        blank.push(element.id)
        continue
      }
      const off = sizeOff(node, element.size)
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
    states[element.id] = nodes.length === 0 ? 'missing' : built === 0 ? 'content' : built === nodes.length ? 'being-built' : 'mixed'
  }
  const unknown = [...new Set(found.map((f) => f.id).filter((id) => id.startsWith(`${page}.`) && !known.has(id)))]
  return { missing, blank: [...new Set(blank)], wrongSize: [...new Set(wrongSize)], unknown, placeholder, checked: registry.length, states, notes }
}
