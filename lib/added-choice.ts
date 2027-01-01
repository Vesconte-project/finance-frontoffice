/** The names of an address that an option chooses: one, or several that go together. */
export type Chosen = string | readonly string[]

/**
 * What an option chooses, added to an address that can hold choices the option does not know of: its own address was made for the page as
 * it was drawn. All four are the part of an address after its path. `chooses` is taken as `to` has it, the same as drawn too: that is
 * how a choice on its way is taken back. What else `to` changes of `from`, which it was made from, goes with it (the page of a list that
 * begins again). The rest of `to` is not the option's, except a name that the drawn page did without (`drawn`): it was open on a default,
 * which the option names.
 */
export function addedChoice(standing: string, { chooses, from, to, drawn }: { chooses: Chosen; from: string; to: string; drawn: string }): string {
  const next = new URLSearchParams(standing), before = new URLSearchParams(from), after = new URLSearchParams(to), page = new URLSearchParams(drawn), own = [chooses].flat()
  for (const name of new Set([...own, ...before.keys(), ...after.keys()])) {
    const value = after.get(name)
    if (!own.includes(name) && value === before.get(name) && (page.has(name) || next.has(name))) continue
    if (value === null) next.delete(name)
    else next.set(name, value)
  }
  const text = next.toString()
  return text ? `?${text}` : ''
}

/** The part of an address after its path, without a place on the page. */
export const queryOf = (href: string): string => href.split('#')[0]!.split('?')[1] ?? ''
