'use client'

import { useAddedChoice } from '@/hooks/useAddedChoice'
import { queryOf } from '@/lib/added-choice'

/** What a form that opens this page again takes along from its address, with what was chosen while a page is on its way. `from` is the address as drawn. */
export default function StandingFields({ names, from }: { names: readonly string[]; from: string }) {
  const [wanted] = useAddedChoice(from), drawn = new URLSearchParams(queryOf(from)), standing = wanted === null ? drawn : new URL(wanted).searchParams
  return names.map((name) => {
    // A default that the page names and its address does not.
    const value = standing.get(name) ?? (name === 'job' ? drawn.get(name) : null)
    return value ? <input key={name} type="hidden" name={name} value={value} /> : null
  })
}
