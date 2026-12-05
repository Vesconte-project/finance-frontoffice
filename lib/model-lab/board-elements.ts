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
  /** Drawn once in each row of this kind (`thesis`: once in each thesis row); absent: at least once on the page. */
  each?: 'thesis'
  /**
   * Every width, explicitly: its size there, or why that width's board leaves it out. No
   * element can vanish at a width by omission; the tablet width has no board, so an element
   * is drawn there unless a reason says otherwise.
   */
  at: Readonly<Record<BoardViewport, BoardSize | BoardAbsence>>
}>

export const BOARD_PAGES = ['home', 'composer-job', 'composer-stocks', 'composer-target', 'composer-features', 'composer-model', 'composer-rules', 'composer-review'] as const
export type BoardPage = (typeof BOARD_PAGES)[number]

/** Composer boards: "Prices to Nov 11, 2026" beside the title. No price date is served. */
function PRICES_TO(page: BoardPage, board: string): BoardElement {
  return { id: `${page}.prices-to`, name: 'Prices to', board, at: { desktop: { width: 180, height: 32 }, tablet: { width: 180, height: 32 }, phone: { width: 180, height: 32 } } }
}

const NOT_ON_HOME_PHONE = 'HomePhone: one column of theses, recent runs and kept models, without it'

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
      id: 'home.start-by-job', name: 'Start by job', board: '1.1 · Lab home',
      at: { desktop: { width: 1100, height: 150 }, tablet: { width: 700, height: 150 }, phone: { absent: NOT_ON_HOME_PHONE } },
    },
  ],
  // Composer boards (round 3, Composer1..7): one page per step, at its `?step=` address. The step
  // body is 910 px wide at 1440, 714 at 820 and 324 at 390 (the frame's container and rail).
  'composer-job': [
    PRICES_TO('composer-job', 'Composer1 · Job'),
    {
      id: 'composer-job.job-decides', name: 'What the job decides', board: 'Composer1 · Job',
      at: { desktop: { width: 910, height: 300 }, tablet: { width: 714, height: 300 }, phone: { width: 324, height: 300 } },
    },
    {
      id: 'composer-job.ideas', name: 'From a thesis', board: 'Composer1 · Job',
      at: { desktop: { width: 910, height: 36 }, tablet: { width: 714, height: 36 }, phone: { width: 324, height: 36 } },
    },
  ],
  'composer-stocks': [
    PRICES_TO('composer-stocks', 'Composer2 · Stocks'),
    {
      // Composer2 draws it beside "Stored with the run" at desktop width.
      id: 'composer-stocks.prices-on-file', name: 'Prices on file', board: 'Composer2 · Stocks',
      at: { desktop: { width: 474, height: 190 }, tablet: { width: 714, height: 190 }, phone: { width: 324, height: 190 } },
    },
    {
      id: 'composer-stocks.stored-with-run', name: 'Stored with the run', board: 'Composer2 · Stocks',
      at: { desktop: { width: 412, height: 110 }, tablet: { width: 714, height: 110 }, phone: { width: 324, height: 110 } },
    },
  ],
  'composer-target': [
    PRICES_TO('composer-target', 'Composer3 · Target'),
    {
      id: 'composer-target.hit-means', name: 'Hit means', board: 'Composer3 · Target',
      at: { desktop: { width: 910, height: 60 }, tablet: { width: 714, height: 60 }, phone: { width: 324, height: 60 } },
    },
    {
      id: 'composer-target.classes', name: 'Classes', board: 'Composer3 · Target',
      at: { desktop: { width: 443, height: 76 }, tablet: { width: 345, height: 97 }, phone: { width: 324, height: 97 } },
    },
    {
      id: 'composer-target.beats-by', name: 'Beats by at least', board: 'Composer3 · Target',
      at: { desktop: { width: 443, height: 76 }, tablet: { width: 345, height: 97 }, phone: { width: 324, height: 97 } },
    },
    {
      id: 'composer-target.past-hit-rate', name: 'Past hit rate', board: 'Composer3 · Target',
      at: { desktop: { width: 910, height: 270 }, tablet: { width: 714, height: 270 }, phone: { width: 324, height: 270 } },
    },
  ],
  'composer-features': [
    PRICES_TO('composer-features', 'Composer4 · Features'),
    {
      id: 'composer-features.feature-sets', name: 'Start from a set', board: 'Composer4 · Features',
      at: { desktop: { width: 910, height: 190 }, tablet: { width: 714, height: 190 }, phone: { width: 324, height: 190 } },
    },
    {
      // Being built at 210 px while the catalogue is not served; one bar per source once it is.
      id: 'composer-features.catalogue', name: 'Catalogue', board: 'Composer4 · Features',
      at: { desktop: { width: 910, height: 210 }, tablet: { width: 714, height: 210 }, phone: { width: 324, height: 210 } },
    },
    {
      id: 'composer-features.selected-features', name: 'Selected features', board: 'Composer4 · Features',
      at: { desktop: { width: 910, height: 400 }, tablet: { width: 714, height: 400 }, phone: { width: 324, height: 400 } },
    },
  ],
  'composer-model': [
    PRICES_TO('composer-model', 'Composer5 · Model'),
    {
      // Served names, notes and tags; what each model does, its flexibility and its price stay Being built in each card.
      id: 'composer-model.model-cards', name: 'Model cards', board: 'Composer5 · Model',
      at: { desktop: { width: 910, height: 280 }, tablet: { width: 714 }, phone: { width: 324 } },
    },
    {
      // B4.8, served: the preset and every hyperparameter of the chosen model, open (round 3).
      id: 'composer-model.settings', name: 'Model settings', board: 'Composer5 · Model',
      at: { desktop: { width: 910 }, tablet: { width: 714 }, phone: { width: 324 } },
    },
    {
      id: 'composer-model.how-tested', name: 'How it is tested', board: 'Composer5 · Model',
      at: { desktop: { width: 910, height: 90 }, tablet: { width: 714, height: 90 }, phone: { width: 324, height: 90 } },
    },
    {
      // Learns from, Tests on, Embargo, Features delayed by (served); Window Being built; Sealed final year (round 3).
      id: 'composer-model.testing-fields', name: 'Testing fields', board: 'Composer5 · Model',
      at: { desktop: { width: 910 }, tablet: { width: 714 }, phone: { width: 324 } },
    },
  ],
  'composer-rules': [
    PRICES_TO('composer-rules', 'Composer6 · Rules'),
    {
      // The chart scales with its width; production draws Being built at the desktop height.
      id: 'composer-rules.rules-chart', name: 'Rules on confidence', board: 'Composer6 · Rules',
      at: { desktop: { width: 910, height: 300 }, tablet: { width: 714 }, phone: { width: 324 } },
    },
    {
      // Direction and Portfolio are not served: their places stay Being built inside the group.
      id: 'composer-rules.positions', name: 'Positions', board: 'Composer6 · Rules',
      at: { desktop: { width: 910, height: 300 }, tablet: { width: 714 }, phone: { width: 324 } },
    },
  ],
  'composer-review': [
    PRICES_TO('composer-review', 'Composer7 · Review'),
    {
      id: 'composer-review.report-shows', name: 'Report shows', board: 'Composer7 · Review',
      at: { desktop: { width: 439, height: 60 }, tablet: { width: 714, height: 60 }, phone: { width: 324, height: 60 } },
    },
    {
      id: 'composer-review.round-trip', name: 'Round trip', board: 'Composer7 · Review',
      at: { desktop: { width: 439, height: 50 }, tablet: { width: 714, height: 50 }, phone: { width: 324, height: 50 } },
    },
    {
      // "This run makes N" is the quote's; the tries so far and where the run lands stay Being built in the lines.
      id: 'composer-review.run-context', name: 'Run context', board: 'Composer7 · Review',
      at: { desktop: { width: 439, height: 50 }, tablet: { width: 714, height: 50 }, phone: { width: 324, height: 50 } },
    },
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
      const off = ids.filter((row) => nodes.filter((n) => n.row === row).length !== 1)
      const stray = nodes.filter((n) => n.row === null || !ids.includes(n.row)).length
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
