/**
 * The page-wide choices a research page can carry in its address, and nowhere else. A tab
 * bar takes every one of these along to the next tab, so a new page-wide choice starts by
 * being named here. `currency` is the reader's currency, the same on company pages.
 */
export const VIEW_PARAMS = ['currency', 'against', 'beside', 'known', 'grade', 'maturity', 'market'] as const
export type ViewParam = (typeof VIEW_PARAMS)[number]

/** One page-wide choice with its own options. The default is the first option unless named. */
export type ViewChoice = {
  param: Exclude<ViewParam, 'currency'>
  /** One or two words: "Against", "As known on". */
  label: string
  options: readonly { value: string; label: string }[]
  /** Not written in the address. */
  defaultValue?: string
}

/** The reader's currency: the same `?currency=` choice as on a company page. */
export type CurrencyView = {
  param: 'currency'
  /** The currency the page's value is quoted in, which is the default. */
  own: string
  /** What stands beside it in the list: "Traded price", "Daily rate". */
  note?: string
  /** The value exists in each currency (an exchange rate), so none of them reads as converted. */
  exact?: boolean
  /** Codes, when a page takes fewer than the site converts to. Left out, all of those. */
  codes?: readonly string[]
}
export type PageView = CurrencyView | ViewChoice
/** Three at most: a fourth choice belongs in the block it changes. */
export type PageViews = readonly PageView[]

/**
 * The page-wide choices of each tab, by tab key: the ones its main chart follows, and no other.
 * The band draws them and every block of the tab reads them. A tab left out has none: a choice
 * that changes one of its blocks stands in that block.
 */
export type TabChoices = Readonly<Record<string, PageViews>>

type Address = { get(name: string): string | null } | null | undefined

/** An address as a tab reads it: a choice carried from another tab and not offered here says nothing. */
export const offeredIn = (views: PageViews, from: Address): { get(name: string): string | null } => ({
  get: (name) => (views.some((view) => view.param === name) ? from?.get(name) ?? null : null),
})

export function withViewParam(href: string, param: ViewParam, value: string | null): string {
  const [pathAndQuery, hash] = href.split('#', 2)
  const [path, query = ''] = pathAndQuery.split('?', 2)
  const params = new URLSearchParams(query)
  if (value) params.set(param, value)
  else params.delete(param)
  const search = params.toString()
  return `${path}${search ? `?${search}` : ''}${hash ? `#${hash}` : ''}`
}

/** The address with the page-wide choices of the page it is opened from; other parameters stay behind. */
export function carryViewParams(href: string, from: { get(name: string): string | null } | null): string {
  return VIEW_PARAMS.reduce((to, param) => {
    const value = from?.get(param)
    return value ? withViewParam(to, param, value) : to
  }, href)
}

/** The options of a choice for a control inside a block, where a tab offers it there and not in the band. */
export const viewOptions = (choice: ViewChoice): { key: string; label: string }[] => choice.options.map(({ value, label }) => ({ key: value, label }))

export const viewDefault = (choice: ViewChoice): string => choice.defaultValue ?? choice.options[0]?.value ?? ''

/** What the reader chose. An address that names no option of this choice reads as the default. */
export function viewValue(choice: ViewChoice, raw: string | readonly string[] | null | undefined): string {
  const asked = typeof raw === 'string' ? raw : raw?.[0]
  return choice.options.some((option) => option.value === asked) ? asked! : viewDefault(choice)
}
