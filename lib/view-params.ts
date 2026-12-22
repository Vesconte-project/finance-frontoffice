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

export const viewDefault = (choice: ViewChoice): string => choice.defaultValue ?? choice.options[0]?.value ?? ''

/** What the reader chose. An address that names no option of this choice reads as the default. */
export function viewValue(choice: ViewChoice, raw: string | readonly string[] | null | undefined): string {
  const asked = typeof raw === 'string' ? raw : raw?.[0]
  return choice.options.some((option) => option.value === asked) ? asked! : viewDefault(choice)
}
