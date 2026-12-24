/**
 * The tabs of a research page that is not a company's: each one lives at
 * `basePath/key`, except the first, which is the page's own address.
 * Company tabs keep their own addresses in `components/stocks/stock-nav-config.ts`.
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
