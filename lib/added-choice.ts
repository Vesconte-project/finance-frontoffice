/**
 * What an option changes, added to an address that can hold choices the option does not know of: its own address was made for the page as
 * it was drawn. All four are the part of an address after its path. `from` is what `to` was made from: what both have is not the option's
 * to change, except a name that the drawn page did without (`drawn`): the page was open on a default, which the option names.
 */
export function addedChoice(standing: string, { from, to, drawn }: { from: string; to: string; drawn: string }): string {
  const next = new URLSearchParams(standing), before = new URLSearchParams(from), after = new URLSearchParams(to), page = new URLSearchParams(drawn)
  for (const name of new Set([...before.keys(), ...after.keys()])) {
    const value = after.get(name)
    if (value === before.get(name) && (page.has(name) || next.has(name))) continue
    if (value === null) next.delete(name)
    else next.set(name, value)
  }
  const text = next.toString()
  return text ? `?${text}` : ''
}

/** The part of an address after its path, without a place on the page. */
export const queryOf = (href: string): string => href.split('#')[0]!.split('?')[1] ?? ''
