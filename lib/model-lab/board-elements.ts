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

export const BOARD_PAGES = ['home', 'run', 'checks', 'variants', 'compare'] as const
export type BoardPage = (typeof BOARD_PAGES)[number]

const NOT_ON_HOME_PHONE = 'HomePhone: one column of theses, recent runs and kept models, without it'

/* ---------- RESULTS unit: round-3 RunReport, RunReport-Checks, RunSet, Compare ---------- */

/** No phone board exists for the result pages: drawn at 390 px, stacked, and not size-checked there. */
const NO_PHONE = (board: string): BoardAbsence => ({ absent: `${board.replace(/-/g, '')}: no phone board; drawn stacked at 390 px` })
/** At 820 px the three columns stack: heights are the board's, widths follow the one column (a width-only element keeps its board width as a floor). */
const el = (id: string, name: string, board: string, desktop: BoardSize, tablet: BoardSize = desktop.height === undefined ? desktop : { height: desktop.height }): BoardElement => ({
  id, name, board, at: { desktop, tablet, phone: NO_PHONE(board) },
})

const RESULT_ELEMENTS: Readonly<Record<Exclude<BoardPage, 'home'>, readonly BoardElement[]>> = {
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
    el('checks.holdout-timeline', 'Tested and sealed', 'RunReport-Checks', { width: 342, height: 40 }),
    el('checks.test-holdout', 'Test with hold-out', 'RunReport-Checks', { width: 156, height: 40 }),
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
