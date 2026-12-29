import { flushSync } from 'react-dom'
import type { DrawnCloud } from '@/components/companies/fly-clouds'
import { COMPANY, createGlide } from '@/components/companies/glide'
import { createHeldPress } from '@/components/companies/held-press'
import { focusPart, nameOfFocus } from '@/components/companies/parts'
import { createSignal, type Signal } from '@/components/companies/signal'
import { readSize } from '@/components/companies/useSize'
import type { Catalogue } from '@/lib/companies/catalogue'
import { MOST_FIGURES } from '@/lib/companies/choice'
import { FIGURE_KEYS, type FigureKey } from '@/lib/companies/contract'
import { FIGURE_WORDS } from '@/lib/companies/figures'
import { FIVE_AT_MOST } from '@/lib/companies/words'
import { beginChange, changeUnderway, endChange, missedBy, showChanges, withChange, type ListChange } from '@/lib/watched/changes'
import { inRankingColours, withFigure, withoutFigure } from '@/lib/watched/figures'
import { keepWatchWork, readWatchWork } from '@/lib/watched/keep'
import { isSameOrder, nameOf, type ListOrder, type SavedCompany } from '@/lib/watched/order'
import { keptRanking } from '@/lib/watched/ranking'
import { hasSameLines, linesOf, viewOf, type Watched } from '@/lib/watched/view'
import { addedAloud, backAloud, CLEARED, orderAloud, removedAloud, REMOVING, SAVING, shownAloud } from '@/lib/watched/words'
import { changeWatchlist } from './watch-api'

/** What the next press of "Undo" brings back. */
export type Undone =
  | ({ what: 'figures' } & Pick<Watched, 'figures' | 'order'>)
  /** The name its row had, where that stood, and among which companies. */
  | { what: 'company'; company: SavedCompany; name: string; index: number; missing: boolean }

/** A company on its way out of the list or back into it, or one that did not get there. */
export type Moving = ListChange & { failed: boolean }

export type WatchState = Watched & {
  open: string | null
  /** Below 1200 px: the figures to choose from are unfolded. */
  panel: boolean
  /** The figure whose own order is offered. */
  asking: FigureKey | null
  undone: Undone | null
  moving: Moving | null
  /** What a screen reader hears. */
  aloud: string
  /** The figures that have just come: their branches draw themselves. */
  grown: readonly FigureKey[]
  /** How many orders were made on this visit: each one sends a light along the page. */
  orders: number
  /** The reader has done something: nothing arrives by itself any more. */
  touched: boolean
}

type How = {
  /** The part that gets the focus, by its `data-at`. */
  focus?: string
  /** The part that stays where it was on the screen, or goes to `at`; `clear` when it must not end under the names of the columns. */
  keep?: { part: string; at?: number; clear?: boolean }
  /** No movement: the page changes at once. */
  atOnce?: boolean
  aloud?: string
  grown?: readonly FigureKey[]
}

/** The page the board moves, once it is drawn. */
type Stage = {
  element: HTMLElement
  /** The canvas over the page that the clouds travel on. */
  sky: HTMLCanvasElement
  scrollTo: (top: number, smooth: boolean) => void
  /** The reader asked for less movement. */
  still: boolean
}

/** The site's header at its tallest. */
const HEADER_PX = 72
const AIR_PX = 12
/** From the foot of the screen to what is said about a company just removed. */
const FOOT_PX = 160

/** A change goes on when the reader leaves the page that sent it. */
function stillMoving(): Moving | null {
  const change = changeUnderway()
  return change ? { ...change, failed: false } : null
}

/** Once the change of a company has ended: what is still on its way, unless another one did not get there, which stays until the reader answers it. */
const movingAfter = ({ moving }: WatchState, ticker: string): Moving | null =>
  moving?.failed && moving.company.ticker !== ticker ? moving : stillMoving()

const isSmall = () => readSize() !== 'desk'
const isPhone = () => readSize() === 'phone'
const alone = (saved: readonly SavedCompany[]) => (saved.length === 1 ? saved[0]!.ticker : null)

/** What the server sends: it does not know what this browser keeps. */
const arriving = (saved: readonly SavedCompany[]): WatchState => ({
  saved,
  figures: null,
  order: { by: 'name' },
  ranking: null,
  open: null,
  panel: false,
  asking: null,
  undone: null,
  moving: null,
  aloud: '',
  grown: [],
  orders: 0,
  touched: false,
})

/** Of the changes a list misses, the one it says when it comes: the last one pressed on the list. The others are simply in it. */
const lateOn = (readAt: string) => missedBy(readAt).findLast(({ byStar }) => !byStar)

/** What this tab left, or the figures of the reader's ranking, A to Z. */
function arrived(sent: readonly SavedCompany[], readAt: string): WatchState {
  const { figures, order, open, list } = readWatchWork()
  const ranking = keptRanking(FIGURE_KEYS)
  const late = lateOn(readAt)
  const missed = missedBy(readAt).filter((change) => change !== late)
  // A company saved after this answer was read is not in it.
  const known = new Map([...missed.map(({ company }) => company), ...sent].map((company) => [company.ticker, company]))
  // The list this tab kept has every change since.
  const tickers = list?.readAt === readAt ? list.tickers : missed.reduce(withChange, sent.map(({ ticker }) => ticker))
  const saved = tickers.map((ticker) => known.get(ticker) ?? { ticker, name: null })
  const isAsLeft = list?.tickers.join() === saved.map(({ ticker }) => ticker).join()
  return {
    ...arriving(saved),
    figures: figures && inRankingColours(figures, ranking ?? []),
    order,
    ranking,
    moving: stillMoving(),
    // Closed counts only for the list it was closed on: on any other, a company alone is open.
    open: saved.find(({ ticker }) => ticker === open)?.ticker ?? (isAsLeft ? null : alone(saved)),
  }
}

export type WatchBoard = ReturnType<typeof createWatchBoard>
export type WatchActions = WatchBoard['actions']

/**
 * What the reader chose on the watchlist and what it does to the page. As on `/companies` it
 * lives outside the components: every change measures the page before it and moves it after it.
 */
export function createWatchBoard(sent: readonly SavedCompany[], readAt: string, pointed: Signal<number | null>, explained: Signal<FigureKey | null>) {
  const board = createSignal(arriving(sent))
  let stage: Stage | null = null
  let catalogue: Catalogue | null = null
  /** The figures' clouds as they are drawn now. */
  const drawn = new Map<FigureKey, DrawnCloud>()
  const glide = createGlide()
  const held = createHeldPress(pointed, explained)

  const find = (selector: string) => stage?.element.querySelector<HTMLElement>(selector) ?? null
  const topOf = (part: string) => find(`[data-at="${part}"]`)?.getBoundingClientRect().top ?? 0
  const view = (state = board.get()) => viewOf(state, catalogue)

  const keepWork = ({ figures, order, open, saved }: WatchState) =>
    keepWatchWork({ figures, order, open, list: { readAt, tickers: saved.map(({ ticker }) => ticker) } })

  function change(step: (state: WatchState) => WatchState, { focus, keep, atOnce, aloud = '', grown = [] }: How = {}) {
    if (!stage) return
    const { element, sky, still } = stage
    const before = board.get()
    const after = step(before)
    if (after === before) return
    const [was, now] = [view(before), view(after)]
    const moved = !hasSameLines(was, now)
    glide.stop()
    const arrive = !still && !keep && !atOnce && was.companies.length > 0 ? glide.begin(element, drawn, !isSmall()) : null
    const keptAt = keep ? (keep.at ?? topOf(keep.part)) : 0
    const focused = nameOfFocus(element)
    // The browser would follow a company to its new place, or the end of a card that closed.
    const root = document.documentElement
    root.style.overflowAnchor = 'none'

    const next = { ...after, aloud, grown, orders: before.orders + (arrive && moved ? 1 : 0), touched: true }
    keepWork(next)
    // At once, so the page can be measured in its new shape.
    flushSync(() => board.set(next))
    requestAnimationFrame(() => requestAnimationFrame(() => {
      root.style.overflowAnchor = ''
    }))

    // A figure that changes place is drawn anew there: the focus goes with it.
    const target = focus ?? (nameOfFocus(element) === focused ? null : focused)
    if (target) focusPart(element, target)
    const by = keep ? topOf(keep.part) - (keep.clear ? Math.max(keptAt, underNames()) : keptAt) : 0
    // Even a scroll of nothing would stop the one a wheel has begun.
    if (by !== 0) scrollBy(by)
    arrive?.({ canvas: sky, order: moved ? { symbols: linesOf(now).map(({ ticker }) => ticker), wasOrdered: true } : null })
  }

  const scrollBy = (top: number) => stage?.scrollTo(window.scrollY + top, false)
  const toTop = () => stage?.scrollTo(0, false)

  /** How far down the names of the columns reach once the site's header stands over them. */
  const underNames = () => HEADER_PX + (find('[data-list-heading]')?.offsetHeight ?? 0) + AIR_PX

  /** The order asked for: by the name or the day the list was changed, by the ranking, or by one figure. */
  function orderBy(order: ListOrder) {
    const { asking } = board.get()
    if (isSameOrder(view().order, order)) return change((now) => ({ ...now, asking: null }), { atOnce: true })
    const focus = order.by === 'figure' && asking ? (isSmall() ? `ask:${asking}` : `order:${asking}`) : undefined
    change((now) => ({ ...now, order, asking: null, undone: null }), { focus, aloud: orderAloud(order) })
    held.hold()
  }

  const isSeen = (part: Element) => {
    const { top, bottom } = part.getBoundingClientRect()
    return bottom > 0 && top < window.innerHeight
  }

  /**
   * What stays where it is while a company goes or comes back: another one the reader has open by
   * now, or else its own place, or else, when that is not on the screen, the first company that is.
   */
  function steady(from: { element: Element | null; part: string }, to: string): How['keep'] {
    const { open } = board.get()
    const rows = [...(stage?.element.querySelectorAll(`[${COMPANY}]`) ?? [])]
    const steadiest = [rows.find((row) => row.getAttribute(COMPANY) === open), from.element, ...rows].find((one) => one && isSeen(one))
    if (!steadiest) return undefined
    if (steadiest !== from.element) return { part: `company:${steadiest.getAttribute(COMPANY)}` }
    return { part: to, at: Math.min(topOf(from.part), window.innerHeight - FOOT_PX), clear: true }
  }

  /** The focus goes from what leaves the page to what takes its place, and stays wherever else the reader took it. */
  function goesWith(element: Element | null, wasPressedHere: boolean): boolean {
    const focused = document.activeElement
    return element?.contains(focused) || (wasPressedHere && (focused === null || focused === document.body))
  }

  function takeOut(company: SavedCompany, wasPressedHere: boolean) {
    const { ticker } = company
    const { rows, missing } = view()
    const [inRows, inMissing] = [rows, missing].map((group) => group.findIndex((one) => one.ticker === ticker)) as [number, number]
    const from = { element: find(`[${COMPANY}="${ticker}"]`), part: `company:${ticker}` }
    const isLast = board.get().saved.length === 1
    const name = nameOf(company, catalogue)
    change((now) => {
      const saved = now.saved.filter((one) => one.ticker !== ticker)
      return {
        ...now,
        saved,
        open: alone(saved) ?? (now.open === ticker ? null : now.open),
        moving: movingAfter(now, ticker),
        undone: { what: 'company', company, name, index: Math.max(inRows, inMissing), missing: inRows < 0 },
      }
    }, { keep: isLast ? undefined : steady(from, 'removed'), atOnce: true, focus: goesWith(from.element, wasPressedHere) ? 'undo' : undefined, aloud: removedAloud(name) })
    if (isLast) toTop()
  }

  function putBack(company: SavedCompany, wasPressedHere: boolean) {
    const part = `company:${company.ticker}`
    const from = { element: find('[data-at="removed"]'), part: 'removed' }
    const { undone: wasUndone } = board.get()
    const isBack = wasUndone?.what === 'company' && wasUndone.company.ticker === company.ticker
    const name = nameOf(company, catalogue)
    change((now) => {
      // The list has it again as the last one added.
      const saved = [company, ...now.saved]
      return {
        ...now,
        saved,
        // One that was open because it was alone closes.
        open: alone(saved) ?? (now.saved.length === 1 ? null : now.open),
        moving: movingAfter(now, company.ticker),
        undone: isBack ? null : now.undone,
      }
    }, { keep: board.get().saved.length > 0 ? steady(from, part) : undefined, atOnce: true, focus: goesWith(from.element, wasPressedHere) ? part : undefined, aloud: isBack ? backAloud(name) : addedAloud(name) })
  }

  /** How a change ended, on the page that is on the screen by then. */
  function settle({ act, company }: ListChange, isMade: boolean, wasPressedHere: boolean) {
    const { saved, moving } = board.get()
    const listed = saved.find(({ ticker }) => ticker === company.ticker)
    // A list the server read after the change has it already.
    if ((listed !== undefined) === (act === 'save')) {
      if (moving) change((now) => ({ ...now, moving: movingAfter(now, company.ticker) }), { atOnce: true })
    } else if (!isMade) change((now) => ({ ...now, moving: { act, company, failed: true } }), { atOnce: true })
    // The star does not know the company's name.
    else if (act === 'remove') takeOut(listed ?? company, wasPressedHere)
    else putBack(company, wasPressedHere)
  }

  /** The list changes here when it has changed for the account, and not before. Meanwhile no other change can be pressed. */
  async function send(act: Moving['act'], company: SavedCompany) {
    if (board.get().moving?.failed === false) return
    const sent: Moving = { act, company, failed: false }
    beginChange(sent)
    change((now) => ({ ...now, moving: sent }), { atOnce: true, aloud: act === 'remove' ? REMOVING : SAVING })
    const at = await changeWatchlist(act, company.ticker)
    endChange(sent, at, stage !== null)
  }

  /** Another tab saves and deletes the ranking too, and a page that comes back with Back has not heard of it. */
  function listenToRanking(): () => void {
    window.addEventListener('storage', readRanking)
    window.addEventListener('pageshow', readRanking)
    return () => {
      window.removeEventListener('storage', readRanking)
      window.removeEventListener('pageshow', readRanking)
    }
  }

  function readRanking() {
    const now = board.get()
    const ranking = keptRanking(catalogue?.keys ?? FIGURE_KEYS)
    if (JSON.stringify(ranking) === JSON.stringify(now.ranking)) return
    board.set({ ...now, ranking, figures: now.figures && inRankingColours(now.figures, ranking ?? []) })
  }

  const actions = {
    choose(key: FigureKey) {
      const { figures, companies } = view()
      if (figures.length >= MOST_FIGURES) return change((now) => ({ ...now }), { atOnce: true, aloud: FIVE_AT_MOST })
      explained.set(null)
      change((now) => ({ ...now, figures: withFigure(figures, key, now.ranking ?? []), panel: isSmall(), undone: null }), {
        focus: `remove:${key}`,
        grown: [key],
        aloud: shownAloud(key, companies.length),
      })
      held.hold()
    },
    remove(key: FigureKey) {
      const left = withoutFigure(view().figures, key)
      explained.set(null)
      change((now) => ({
        ...now,
        figures: left,
        asking: now.asking === key ? null : now.asking,
        // On a tablet the figures never fold away before one is chosen.
        panel: now.panel && (left.length > 0 || isPhone()),
        undone: null,
      }), { focus: `choose:${key}`, aloud: removedAloud(FIGURE_WORDS[key].name) })
      held.hold()
    },
    orderBy,
    /** Below 1200 px, and while the ranking orders the list, a figure's own order is behind its name. */
    ask(key: FigureKey) {
      const opens = board.get().asking !== key
      change((now) => ({ ...now, asking: opens ? key : null }), { atOnce: true, focus: opens && held.byKeyboard() ? `order:${key}` : undefined })
    },
    clear() {
      const { figures, order } = board.get()
      toTop()
      change((now) => ({
        ...now,
        figures: [],
        order: order.by === 'added' ? order : { by: 'name' },
        panel: false,
        asking: null,
        undone: { what: 'figures', figures, order },
      }), { focus: 'undo', aloud: CLEARED })
      held.hold()
    },
    undo() {
      const { undone } = board.get()
      if (undone?.what === 'company') return void send('save', undone.company)
      if (undone) change((now) => ({ ...now, figures: undone.figures, order: undone.order, undone: null }), { focus: 'title' })
      held.hold()
    },
    useRanking() {
      const { ranking } = board.get()
      if (!ranking) return
      change((now) => ({ ...now, figures: null, order: { by: 'ranking' }, panel: false, undone: null }), {
        focus: 'title',
        grown: ranking.map(({ key }) => key),
        aloud: orderAloud({ by: 'ranking' }),
      })
      held.hold()
    },
    /** On a phone the figures to choose from are behind one line. */
    togglePanel() {
      const opens = !board.get().panel
      change((now) => ({ ...now, panel: opens }), { atOnce: true })
      const first = opens ? find('[data-at^="choose:"]') : (find('[data-at="panel"]') ?? find('[data-at="edit"]'))
      first?.focus({ preventScroll: true })
    },
    editFigures() {
      change((now) => ({ ...now, panel: true, asking: null }), { atOnce: true, focus: 'title' })
      toTop()
    },
    showList() {
      change((now) => ({ ...now, panel: false }), { atOnce: true, focus: 'title' })
      toTop()
      held.hold()
    },
    toggleCompany(ticker: string) {
      change((now) => ({ ...now, open: now.open === ticker ? null : ticker }), { keep: { part: `company:${ticker}` } })
    },
    takeOut(company: SavedCompany) {
      void send('remove', company)
    },
    /** The change that did not happen, once more. */
    tryAgain() {
      const { moving } = board.get()
      if (moving) void send(moving.act, moving.company)
    },
    giveUp() {
      const { moving } = board.get()
      if (!moving?.failed) return
      change((now) => ({ ...now, moving: null }), { atOnce: true, focus: moving.act === 'remove' ? `take-out:${moving.company.ticker}` : 'undo' })
    },
    /** Escape folds what is open, the nearest first. */
    fold(from: Element) {
      const { asking, open, panel, saved } = board.get()
      const company = from.closest(`[${COMPANY}]`)?.getAttribute(COMPANY)
      if (asking) change((now) => ({ ...now, asking: null }), { atOnce: true, focus: `ask:${asking}` })
      else if (open && open === company && saved.length > 1) {
        change((now) => ({ ...now, open: null }), { keep: { part: `company:${open}`, clear: true }, focus: `company:${open}` })
      } else if (panel && isSmall()) actions.togglePanel()
    },
  }

  return {
    actions,
    drawn,
    held,
    state: board,
    /** The figures are here, or another answer of them. */
    meet(next: Catalogue | null) {
      catalogue = next
      if (stage) readRanking()
    },
    /** The page is drawn: from here on the board can change it, and what this browser keeps can be read. */
    attach(next: Stage): () => void {
      stage = next
      if (!board.get().touched) board.set(arrived(sent, readAt))
      const late = lateOn(readAt)
      // Once React is done with the page.
      if (late) queueMicrotask(() => settle(late, true, false))
      const ends = [held.listen(next.element), listenToRanking(), showChanges(settle)]
      return () => {
        ends.forEach((end) => end())
        glide.stop()
        stage = null
      }
    },
  }
}
