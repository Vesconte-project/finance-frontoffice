import type { Connection } from './view'

export type RelatedGroup = { key: string; items: readonly Connection[] }

/**
 * The sectors of a "Related" orbit: one kind of thing by its `group` (countries by part of the
 * world, companies by industry). The groups that move with the instrument come first and those that move
 * against it last, so each has its own side. What has no measured link is left out.
 */
export function relatedGroups(connections: readonly Connection[]): readonly RelatedGroup[] {
  const tied = connections.filter((item) => item.link && item.group), side = (items: readonly Connection[]) => items.reduce((sum, item) => sum + item.link!.value, 0) / items.length
  return [...new Set(tied.map((item) => item.group!))]
    .map((key): RelatedGroup => ({ key, items: tied.filter((item) => item.group === key).sort((a, b) => Math.abs(b.link!.value) - Math.abs(a.link!.value)) }))
    .sort((a, b) => side(b.items) - side(a.items) || a.key.localeCompare(b.key))
}

/** Those with a link, the closest first, whichever way they moved. */
export const closestFirst = (connections: readonly (Connection | null)[]): Connection[] => connections.flatMap((one) => (one?.link ? [one] : [])).sort((a, b) => Math.abs(b.link!.value) - Math.abs(a.link!.value))
