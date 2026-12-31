/**
 * The page-wide choices a research page can carry in its address, and nowhere else. A tab
 * bar takes every one of these along to the next tab, so a new page-wide choice starts by
 * being named here. `currency` is the reader's currency, the same on company pages.
 */
export const VIEW_PARAMS = ['currency', 'against', 'beside', 'known', 'grade', 'maturity', 'market', 'figure'] as const
export type ViewParam = (typeof VIEW_PARAMS)[number]
/** What a link can open one block of a tab on. Read with the tab it names, and left behind on the way to another. */
export const TAB_PARAMS = ['sector', 'set'] as const
export type TabParam = (typeof TAB_PARAMS)[number]

/** One page-wide choice with its own options. The default is the first option unless named. */
export type ViewChoice = {
  param: Exclude<ViewParam, 'currency'>
  /** One or two words: "Against", "As known on". */
  label: string
  options: readonly { value: string; label: string }[]
  /** Not written in the address. */
  defaultValue?: string
  /** A day of the address holds too when it is not among the options, which may not have come. Whoever has the figures says whether it is kept. */
  days?: true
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
 * On which tabs the control of each page-wide choice is drawn, by tab key: where the main chart
 * follows it. What was chosen holds on every tab of the page (`heldIn`), for the band and for the
 * blocks alike. A choice that changes one block stands in that block and starts from the held one.
 */
export type TabChoices = Readonly<Record<string, PageViews>>

type Address = { get(name: string): string | null } | null | undefined

/**
 * An address as every tab of a page reads it, the band included: a choice made on one tab holds on
 * all of them, whether or not the tab draws its control. One the page never offers says nothing;
 * one that its first figures may still bring (`awaited`) is read as the address has it.
 */
export const heldIn = (choices: TabChoices, from: Address, awaited: TabChoices = {}): { get(name: string): string | null } => ({
  get: (name) => ([choices, awaited].flatMap((given) => Object.values(given)).some((views) => views.some((view) => view.param === name)) ? from?.get(name) ?? null : null),
})

export function withViewParam(href: string, param: ViewParam | TabParam, value: string | null): string {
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

export const viewDefault = (choice: PageView): string => choice.param === 'currency' ? choice.own : choice.defaultValue ?? choice.options[0]?.value ?? ''

const isDay = (text: string) => /^\d{4}-\d{2}-\d{2}$/.test(text) && new Date(`${text}T00:00:00Z`).toJSON()?.startsWith(text) === true

const CODE = /^[A-Z]{3}$/
/** What an address chooses of several page-wide choices, in one word: the band and the tab say with it that they speak of the same figures. */
export const viewOption = (choices: PageViews, from: (param: ViewParam) => string | null | undefined): string => choices.map((choice) => viewValue(choice, from(choice.param))).join(' ')

/** What the reader chose: an option, or the code of a currency the page takes. An address that names no option of this choice reads as the default. */
export function viewValue(choice: PageView, raw: string | readonly string[] | null | undefined): string {
  const asked = typeof raw === 'string' ? raw : raw?.[0]
  if (choice.param === 'currency') return asked && CODE.test(asked) && (!choice.codes || choice.codes.includes(asked)) ? asked : choice.own
  return asked && (choice.options.some((option) => option.value === asked) || (choice.days && isDay(asked))) ? asked : viewDefault(choice)
}
