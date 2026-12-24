import { flushSync } from 'react-dom'
import { sameOrder, type Catalogue } from '@/lib/companies/catalogue'
import {
  chooseFigure, isComplete, MOST_FIGURES, NO_CHOICE, nextNeed, phaseOf, readWeights, removeFigure, restoreChoice, setDirection,
  type Choice, type ChosenFigure,
} from '@/lib/companies/choice'
import type { FigureKey } from '@/lib/companies/contract'
import { forgetSaved, keepWork, readSaved, readWork, SAVED_KEY, saveRanking, type Place, type Work } from '@/lib/companies/keep'
import type { Direction, Order } from '@/lib/companies/order'
import { countCompanies, FIVE_AT_MOST, noLongerOffered, NOT_SAVED, stepsAloud } from '@/lib/companies/words'
import type { DrawnCloud } from './fly-clouds'
import { COMPANY, createGlide } from './glide'
import { createHeldPress } from './held-press'
import { bringIntoView, focusPart, nameOfFocus, visitOf } from './parts'
import { createSignal, type Signal } from './signal'
import { readSize } from './useSize'
import { createWeightDrafts } from './weight-drafts'

export type BoardState = Work & {
  /** What "Clear" took away, until the next choice. */
  undone: Work | null
  /** The ranking saved in this browser. */
  kept: readonly ChosenFigure[] | null
  /** One line beside the title, until the next change. */
  notice: string | null
  /** What a screen reader hears. */
  aloud: string
  /** How many orders were made on this visit: each one sends a light along the page. */
  orders: number
  /** The bars grow in: the order is another one because of a figure or a direction. */
  grows: boolean
  /** The reader has done something: nothing arrives by itself any more. */
  touched: boolean
}

type How = {
  /** The part that gets the focus, by its `data-at`. */
  focus?: string
  /** The company whose row stays where it is on the screen. */
  keep?: string
  grows?: boolean
  /** No movement: the page changes at once. */
  atOnce?: boolean
  aloud?: string
  notice?: string | null
}

/** The page the board moves, once it is drawn. */
export type Stage = {
  element: HTMLElement
  /** The canvas over the page that the clouds travel on. */
  sky: HTMLCanvasElement
  scrollTo: (top: number, smooth: boolean) => void
  /** The reader asked for less movement. */
  still: boolean
}

const NO_WORK: Work = { choice: NO_CHOICE, folded: false, open: null }
/** The site's header and the button at the foot, at their tallest. */
const HEADER_PX = 72
const FOOT_PX = 70
const AIR_PX = 12
/** As many rows as the order can bring on screen at once. */
const FIRST_ROWS = 16
/** The frames in which a part brought to the screen is measured again. */
const LOOKS = 6

const isSmall = () => readSize() !== 'desk'
const isOrdered = (choice: Choice) => phaseOf(choice) === 'ordered'

function firstState(catalogue: Catalogue): BoardState {
  const work = readWork() ?? NO_WORK
  const { choice, gone } = restoreChoice(work.choice.chosen, catalogue.keys, work.choice.counted)
  return {
    choice,
    folded: work.folded && isOrdered(choice),
    open: work.open && catalogue.placeOf(work.open) !== null ? work.open : null,
    undone: null,
    kept: readSaved(),
    notice: gone > 0 ? noLongerOffered(gone) : null,
    aloud: '',
    orders: 0,
    grows: false,
    touched: false,
  }
}

const workOf = ({ choice, folded, open }: Work): Work => ({ choice, folded, open })

/** Without an order nothing is folded. */
const withChoice = (state: BoardState, choice: Choice): BoardState =>
  choice === state.choice ? state : { ...state, choice, folded: state.folded && isOrdered(choice) }

function sayChange(catalogue: Catalogue, { choice }: BoardState, order: Order | null, moved: boolean): string {
  if (order && moved) return `Order updated. ${countCompanies(order.rows.length)}, ${order.missing.length} missing a figure.`
  return choice.chosen.length > 0 ? stepsAloud(choice) : `${countCompanies(catalogue.companies.length)}, A to Z`
}

export type Board = ReturnType<typeof createBoard>
export type BoardActions = Board['actions']

/**
 * What the reader chose and what it does to the page. It lives outside the components because
 * every change measures the page before it and moves it after it: one update, with the numbers
 * typed and not read yet first, then what the press asks for.
 */
export function createBoard(catalogue: Catalogue, pointed: Signal<number | null>, explained: Signal<FigureKey | null>) {
  const board = createSignal(firstState(catalogue))
  let stage: Stage | null = null
  /** The figures' clouds as they are drawn now. */
  const drawn = new Map<FigureKey, DrawnCloud>()
  const glide = createGlide()
  const held = createHeldPress(pointed, explained)
  const drafts = createWeightDrafts(() => change((now) => now))
  let visit = ''
  /** The page the board is on has loaded, images and all. */
  let hasLoaded = false
  /** Where the reader was when the page was left. Used once. */
  let leftAt = readWork()?.place ?? null

  function change(step: (state: BoardState) => BoardState, { focus, keep, grows, atOnce, aloud, notice = null }: How = {}) {
    if (!stage) return
    const { element, sky, still } = stage
    const before = board.get()
    const after = step(withChoice(before, readWeights(before.choice, drafts.take())))
    if (after === before) return
    const [was, now] = [catalogue.orderFor(before.choice), catalogue.orderFor(after.choice)]
    const moved = !sameOrder(was, now)
    const moves = !still && !keep && !atOnce
    glide.stop()
    const arrive = moves ? glide.begin(element, drawn, !isSmall()) : null
    const topOfKept = () => (keep ? find(`[${COMPANY}="${CSS.escape(keep)}"]`)?.getBoundingClientRect().top ?? 0 : 0)
    const keptAt = topOfKept()
    const focused = nameOfFocus(element)
    // The browser would follow a company to its new place, thousands of pixels down the list.
    const root = document.documentElement
    if (!keep) root.style.overflowAnchor = 'none'

    const next = {
      ...after,
      notice,
      aloud: aloud ?? (keep ? '' : sayChange(catalogue, after, now, moved)),
      grows: Boolean(grows && moved),
      orders: before.orders + (moves && moved && now ? 1 : 0),
      touched: true,
    }
    keepWork(next, null)
    // At once, so the page can be measured in its new shape.
    flushSync(() => board.set(next))

    if (!keep) {
      if (!was && now && !isSmall()) startAtFirst()
      requestAnimationFrame(() => requestAnimationFrame(() => {
        root.style.overflowAnchor = ''
      }))
    }
    // A figure that changes place is drawn anew there, and a row stays while its company goes to another: the focus goes with them.
    const target = focus ?? (nameOfFocus(element) === focused ? null : focused)
    if (target) focusPart(element, target)
    if (keep) scrollBy(topOfKept() - keptAt)
    arrive?.({
      canvas: sky,
      order: moved && now ? { symbols: now.rows.slice(0, FIRST_ROWS).map(({ company }) => company.symbol), wasOrdered: was !== null } : null,
    })
  }

  const scrollBy = (top: number, smooth = false) => stage?.scrollTo(window.scrollY + top, smooth)
  const toTop = () => stage?.scrollTo(0, false)
  const focusOn = (name: string) => {
    if (stage) focusPart(stage.element, name)
  }
  const find = (selector: string) => stage?.element.querySelector<HTMLElement>(selector) ?? null
  const choice = () => board.get().choice
  const chosen = (key: FigureKey) => choice().chosen.find((figure) => figure.key === key)

  /** A first order made from further down starts at position 1, just under the heading. */
  function startAtFirst() {
    const [first, heading] = [find(`[${COMPANY}]`), find('[data-list-heading]')]
    if (window.scrollY <= 0 || !first || !heading) return
    const over = first.getBoundingClientRect().top - (heading.offsetHeight + 2)
    if (over < 0) scrollBy(over)
  }

  /** How far the page goes so that a part stands between the site's header and the button at the foot: 0 when it does. */
  function wayTo(name: string): number {
    const part = find(`[data-at="${name}"]`)
    // The list's heading stays on screen, and that button too.
    if (!part || !stage || part.closest('[data-list-heading], [data-at="show"]')) return 0
    const { top, bottom } = part.getBoundingClientRect()
    const foot = stage.element.hasAttribute('data-footed') ? FOOT_PX : 0
    return Math.min(Math.max(0, bottom + AIR_PX - (window.innerHeight - foot)), top - AIR_PX - HEADER_PX)
  }

  /** The focus went to a part of the page: the page goes just far enough to show it. */
  function reveal(name: string) {
    const way = wayTo(name)
    if (way !== 0) scrollBy(way, !stage?.still)
  }

  /** On a small screen the controls a press opened never stay under the button at the foot. */
  function showControls(key: FigureKey) {
    const way = wayTo(`controls:${key}`)
    if (isSmall() && way > 0) scrollBy(way, !stage?.still)
  }

  /**
   * Brings a part of the list to the screen. The rows on the way take their real height only near
   * it, and the site's header comes or goes with the way the page moved, so it looks more than once.
   */
  function show(part: HTMLElement | null, to: 'start' | 'middle') {
    if (!part) return
    let looks = LOOKS
    const bring = () => {
      stage?.scrollTo(bringIntoView(part, to), false)
      looks -= 1
      if (looks > 0) requestAnimationFrame(bring)
    }
    bring()
    ;(part.querySelector('button') ?? part).focus({ preventScroll: true })
  }

  /** The open company when it is on screen, or the first one under the list's heading; none at the top of the page. */
  function placeInList(): Place | null {
    const heading = find('[data-list-heading]')
    if (!stage || !heading) return null
    const under = heading.getBoundingClientRect().bottom
    const boxOf = (row: HTMLElement) => row.getBoundingClientRect()
    const isSeen = (row: HTMLElement) => boxOf(row).bottom > under && boxOf(row).top < window.innerHeight
    const down = Math.max(0, window.scrollY)
    const row = down > 0 && [find(`[${COMPANY}][data-open]`), ...stage.element.querySelectorAll<HTMLElement>(`[${COMPANY}]`)].find((one) => one && isSeen(one))
    if (row) return { visit, company: row.getAttribute(COMPANY)!, top: boxOf(row).top }
    // Left before it has loaded, a refreshed page would open where it stood before the refresh. A loaded one the browser brings back by itself.
    return hasLoaded ? null : { visit, company: '', top: down }
  }

  /** The page is being left: what was typed and not read yet counts, and a refresh or Back finds the place. */
  function leave() {
    const now = board.get()
    keepWork(withChoice(now, readWeights(now.choice, drafts.pending())), placeInList())
  }

  /**
   * Until a page has loaded the browser goes back by itself too, to the pixel where the page was
   * left: the rows on the way do not have their real height yet, and another company stands there.
   */
  function goBackAlone() {
    if (document.readyState === 'complete') return
    const { history } = window
    // Only its last try is stopped, just after `pageshow`: the one before comes with the list, which is still being brought to its place.
    // A page left on 'manual' stays so, and so does every page opened from it.
    window.addEventListener('pageshow', () => {
      history.scrollRestoration = 'manual'
      requestAnimationFrame(() => requestAnimationFrame(() => {
        history.scrollRestoration = 'auto'
      }))
    }, { once: true })
  }

  /** A refresh or Back: the company stands again where it stood, or the page where no company was on screen. */
  function goBackTo({ company, top }: Place) {
    goBackAlone()
    const row = company ? find(`[${COMPANY}="${CSS.escape(company)}"]`) : null
    let looks = LOOKS
    const bring = () => {
      if (!stage || (company && !row?.isConnected)) return
      // Not by the smooth scrolling: for a moment it still knows the page without its list, which is short.
      window.scrollTo(0, row ? window.scrollY + row.getBoundingClientRect().top - top : top)
      looks -= 1
      if (looks > 0) requestAnimationFrame(bring)
    }
    bring()
  }

  /** Says something, or changes a button: nothing on the page moves. */
  const note = (part: Partial<BoardState>, aloud: string, notice: string | null = null) =>
    change((now) => ({ ...now, ...part }), { atOnce: true, aloud, notice })

  function sayDeleted() {
    note({ kept: null }, 'Saved order deleted')
    focusOn('title')
  }

  /** Another tab saves and deletes too, and a page that comes back with Back has not heard of it. */
  function listenToSaved(): () => void {
    const look = (event: Event) => {
      if (event instanceof StorageEvent && event.key !== null && event.key !== SAVED_KEY) return
      board.set({ ...board.get(), kept: readSaved() })
    }
    window.addEventListener('storage', look)
    window.addEventListener('pageshow', look)
    return () => {
      window.removeEventListener('storage', look)
      window.removeEventListener('pageshow', look)
    }
  }

  const actions = {
    choose(key: FigureKey) {
      if (choice().chosen.length >= MOST_FIGURES) return note({}, FIVE_AT_MOST)
      change((now) => ({ ...withChoice(now, chooseFigure(now.choice, key)), undone: null }), { focus: `direction:${key}` })
      showControls(key)
      held.hold()
    },
    remove(key: FigureKey) {
      const place = choice().chosen.findIndex((figure) => figure.key === key)
      change((now) => withChoice(now, removeFigure(now.choice, key)), { grows: true })
      const [plus, left] = [`choose:${key}`, choice().chosen]
      // From down the list its plus is out of sight, and the figure that took its place is not.
      const next = wayTo(plus) === 0 ? null : find(`[data-list-heading] [data-at="remove:${(left[place] ?? left.at(-1))?.key}"]`)
      if (next) next.focus({ preventScroll: true })
      else {
        focusOn(plus)
        if (held.byKeyboard()) reveal(plus)
      }
      held.hold()
    },
    direct(key: FigureKey, direction: Direction) {
      const same = chosen(key)?.direction === direction
      change((now) => (same ? now : withChoice(now, setDirection(now.choice, key, direction))), { grows: true })
      if (same) return
      held.hold()
      const asksWeight = choice().chosen.length > 1 && chosen(key)?.weight === null
      focusOn(asksWeight && held.byMouse() ? `weight:${key}` : `direction:${key}`)
      showControls(key)
    },
    typeWeight: drafts.type,
    readWeights: drafts.read,
    /** Enter reads the number and goes to the next empty box; after the last, to the list or the button that opens it. */
    enterWeight() {
      change((now) => now)
      const empty = choice().chosen.find((figure) => figure.direction && figure.weight === null)
      const next = empty ? `weight:${empty.key}` : !isSmall() ? 'count' : find('[data-at="show"]') ? 'show' : 'title'
      focusOn(next)
      reveal(next)
    },
    clear() {
      toTop()
      change((now) => ({ ...now, ...NO_WORK, undone: workOf(now) }), { focus: 'undo' })
      held.hold()
    },
    undo() {
      change((now) => (now.undone ? { ...now, ...now.undone, undone: null } : now), { focus: 'title', grows: true })
      held.hold()
    },
    /** While a step is missing nothing can be saved: the button goes to that step. */
    save() {
      change((now) => now)
      const need = nextNeed(choice())
      if (need) {
        if (board.get().folded) change((now) => ({ ...now, folded: false }))
        focusOn(`${need.need === 'direction' ? 'direction' : 'weight'}:${need.figure.key}`)
        return reveal(`controls:${need.figure.key}`)
      }
      if (!isComplete(choice())) return
      if (saveRanking(choice().chosen)) note({ kept: choice().chosen }, 'Saved in this browser')
      else note({}, NOT_SAVED, NOT_SAVED)
    },
    openSaved() {
      const kept = readSaved()
      if (!kept) return sayDeleted()
      const { choice: saved, gone } = restoreChoice(kept, catalogue.keys)
      const folded = isSmall() && isOrdered(saved)
      change((now) => ({ ...now, choice: saved, folded, kept, undone: null }), {
        focus: 'title',
        grows: true,
        notice: gone > 0 ? noLongerOffered(gone) : null,
      })
      held.hold()
    },
    deleteSaved() {
      forgetSaved()
      sayDeleted()
    },
    showList() {
      change((now) => ({ ...now, folded: true }), { atOnce: true, focus: 'title' })
      toTop()
      held.hold()
    },
    editFigures() {
      change((now) => ({ ...now, folded: false }), { atOnce: true, focus: 'title' })
      toTop()
    },
    toggleCompany(symbol: string) {
      change((now) => ({ ...now, open: now.open === symbol ? null : symbol }), { keep: symbol })
    },
    /** The site's search found a company of the list: its card opens where it stands. */
    findCompany(symbol: string) {
      change((now) => ({ ...now, open: symbol, folded: isSmall() && isOrdered(now.choice) }))
      show(find(`[${COMPANY}="${CSS.escape(symbol)}"]`), isSmall() ? 'start' : 'middle')
    },
    toLetter(letter: string) {
      show(find(`[data-letter="${CSS.escape(letter)}"]`), 'start')
    },
    toMissing() {
      change((now) => now)
      show(find('[data-at="missing"]'), 'start')
    },
  }

  return {
    actions,
    drawn,
    held,
    moving: glide.moving,
    state: board,
    /** The page is drawn: from here on the board can change it. */
    attach(next: Stage): () => void {
      stage = next
      visit = visitOf()
      // Not asked when the page is left: `readyState` says 'complete' also of a load that was cut short.
      hasLoaded = document.readyState === 'complete'
      const loads = () => {
        hasLoaded = true
      }
      window.addEventListener('pageshow', loads, { once: true })
      if (leftAt?.visit === visit) goBackTo(leftAt)
      leftAt = null
      const ends = [drafts.listen(), held.listen(next.element), listenToSaved()]
      window.addEventListener('pagehide', leave)
      return () => {
        leave()
        window.removeEventListener('pagehide', leave)
        window.removeEventListener('pageshow', loads)
        ends.forEach((end) => end())
        glide.stop()
        stage = null
      }
    },
  }
}
