/**
 * The tabs of a research page: each one lives at `basePath/key`, except the first, which is
 * the page's own address.
 */
export type ResearchTab = { key: string; label: string }

export function tabHref(items: readonly ResearchTab[], basePath: string, key: string): string {
  return key === items[0]?.key ? basePath : `${basePath}/${key}`
}

/** The tab an address is on; an address that names none is on the first. A ticker opens in small letters too. */
export function tabKeyFromPath(items: readonly ResearchTab[], basePath: string, pathname: string): string {
  const segment = pathname.toLowerCase().startsWith(`${basePath.toLowerCase()}/`) ? pathname.slice(basePath.length + 1).split('/')[0] : ''
  return (items.find((item) => item.key === segment) ?? items[0])?.key ?? ''
}

/**
 * The tabs in the row while some may still turn out to have nothing (`said` is undefined for those). One of them, and those
 * after it, wait for its answer: a tab only ever joins the end, so none goes away, and none moves
 * but the one the reader is on, which is there from the start.
 */
export function tabsInRow<T extends ResearchTab>(items: readonly T[], said: (key: string) => boolean | undefined, here: string): readonly T[] {
  const waiting = items.findIndex(({ key }) => key !== here && said(key) === undefined)
  return items.filter(({ key }, place) => key === here || (said(key) && (waiting < 0 || place < waiting)))
}

/**
 * ResearchTabSwipe reports a sideways swipe's progress on `window` under this
 * name, so the tab bar's rail can follow the finger: -1 is the tab before
 * `from`, 1 the one after, 0 `from` itself, and null means the rail rests on the
 * current tab again. `from` is the tab the gesture started on (an index into
 * the tabs); it differs from the current tab while swipes
 * follow one another faster than tabs arrive. Absent, it is the current tab.
 */
export const TAB_SWIPE_EVENT = 'vesconte:ticker-tab-swipe'
export type TabSwipeDetail = {
  progress: number | null
  from?: number
  /** Set once a swipe commits: the tab now on its way, so the bar can select it at once. */
  committed?: number
}
