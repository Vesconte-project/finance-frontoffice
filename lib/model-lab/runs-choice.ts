import { labHref } from './ia'

/**
 * One choice of an option added to an address that can hold choices the option does not know of: `href` is the option's own address, made
 * for the page as it was drawn. The job it was drawn on is named, since another filter could open the page on another one.
 */
export function withChoice(query: string, href: string, name: 'job' | 'kept' | 'group'): string {
  const params = new URLSearchParams(query), to = new URLSearchParams(href.split('?')[1])
  const take = (key: string) => {
    const value = to.get(key)
    if (value === null) params.delete(key)
    else params.set(key, value)
  }
  take(name)
  if (!params.has('job')) take('job')
  // Only whether the page of the list is kept: which one is the address's own.
  for (const key of ['cursor', 'trail']) if (!to.has(key)) params.delete(key)
  const text = params.toString()
  return text ? `${labHref.runs()}?${text}` : labHref.runs()
}
