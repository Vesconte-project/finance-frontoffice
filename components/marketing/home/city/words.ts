import type { City } from './city'

const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve']

/** What the names in gold, or on paper in blue, are: it follows `In gold,`, and is empty when no name, or every name, is. */
export function greatOf({ desk, plain }: City) {
  const great = desk.filter((company) => company.great).length
  return great && great < desk.length ? `the ${great > 1 ? `${NUMBERS[great] ?? great} largest profits` : 'largest profit'}${plain ? ' on this map' : ''}.` : ''
}
