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
   * Set when the board draws one "Being built" block only while the data is missing, and the
   * served page draws it as other parts (columns, one per row) that hold no single box. Then a
   * page without the block is not missing it: its state is `served-as-parts`, and the page's
   * spec checks those parts. The words say which parts.
   */
  servedAs?: string
  /**
   * Every width, explicitly: its size there, or why that width's board leaves it out. No
   * element can vanish at a width by omission; the tablet width has no board, so an element
   * is drawn there unless a reason says otherwise.
   */
  at: Readonly<Record<BoardViewport, BoardSize | BoardAbsence>>
}>

export const BOARD_PAGES = ['home', 'catalogue', 'dossier', 'featuresets'] as const
export type BoardPage = (typeof BOARD_PAGES)[number]

/** Feature Lab boards are drawn at 1440 only: the narrower widths keep each element, full width, at the size it takes there. */
const FULL = (height: number) => ({ desktop: { width: 1312, height }, tablet: { height }, phone: { height } })

/** FV-35 (one screen plus one fold): on a phone the lens opens from one line, the composer's fold (components/model-lab/PhoneFold.tsx). */
const lensOnAPhone = (board: string) => `${board}: no phone board; on a phone the lens opens from one line`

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
  // Feature Lab unit (round-3 FeaturesCatalogue, FeaturesDossier, FeaturesSets).
  catalogue: [
    { id: 'catalogue.count', name: 'Feature count', board: 'FeaturesCatalogue', drawn: 'content', at: { desktop: { height: 18 }, tablet: { height: 18 }, phone: { height: 18 } } },
    { id: 'catalogue.new-set', name: 'New set', board: 'FeaturesCatalogue', drawn: 'content', at: { desktop: { width: 84, height: 40 }, tablet: { width: 84, height: 40 }, phone: { width: 84, height: 40 } } },
    { id: 'catalogue.lens', name: 'Lens', board: 'FeaturesCatalogue', at: { ...FULL(93), phone: { absent: lensOnAPhone('FeaturesCatalogue') } } },
    { id: 'catalogue.sources', name: 'Source tiles', board: 'FeaturesCatalogue', at: FULL(169) },
    { id: 'catalogue.key', name: 'Dot key', board: 'FeaturesCatalogue', drawn: 'content', at: FULL(24) },
    { id: 'catalogue.filters', name: 'Filter row', board: 'FeaturesCatalogue', drawn: 'content', at: FULL(40) },
    {
      id: 'catalogue.statistics',
      name: 'Statistics columns, unserved',
      board: 'FeaturesCatalogue',
      servedAs: 'the Link to target, Holds up, Look-alikes, Verdict and Timing columns, one cell per row',
      // Board: the five columns (150 + 118 + 150 + 130 + 170 px, four 10 px gaps) beside the 12 rows of 60 px.
      at: { desktop: { width: 758, height: 720 }, tablet: { height: 720 }, phone: { absent: 'FeaturesCatalogue: on a phone the table keeps Feature and Status; each dossier holds the statistics' } },
    },
    { id: 'catalogue.table', name: 'Catalogue table', board: 'FeaturesCatalogue', at: { desktop: { width: 1312, height: 894 }, tablet: { height: 894 }, phone: { height: 700 } } },
    { id: 'catalogue.footer', name: 'Keys, verdict rule and data health', board: 'FeaturesCatalogue', at: { desktop: { width: 1270, height: 60 }, tablet: { height: 60 }, phone: { height: 60 } } },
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
    } else if (nodes.length === 0 && !element.servedAs) {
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
    states[element.id] = nodes.length === 0 ? (element.servedAs ? 'served-as-parts' : 'missing') : built === 0 ? 'content' : built === nodes.length ? 'being-built' : 'mixed'
  }
  const unknown = [...new Set(found.map((f) => f.id).filter((id) => id.startsWith(`${page}.`) && !known.has(id)))]
  return { missing, blank: [...new Set(blank)], wrongSize: [...new Set(wrongSize)], unknown, placeholder, checked: registry.length, states, notes }
}
