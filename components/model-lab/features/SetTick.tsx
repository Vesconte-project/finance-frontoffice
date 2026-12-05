'use client'

import { usePathname, useRouter } from 'next/navigation'

/**
 * A set's tick (round-3 FeaturesSets, "Tick two to compare"). Two sets are always ticked, A and B:
 * ticking a third makes it B. Each choice is an address (`?a=&b=`), so the compare is shareable.
 */
export default function SetTick({ id, name, a, b }: { id: string; name: string; a: string; b: string }) {
  const router = useRouter()
  const path = usePathname()
  const ticked = id === a || id === b
  return (
    <input
      type="checkbox"
      checked={ticked}
      aria-label={`Compare ${name}`}
      aria-disabled={ticked}
      title={ticked ? 'Tick another set to compare it instead' : undefined}
      onChange={() => {
        if (ticked) return
        router.replace(`${path}?a=${encodeURIComponent(a)}&b=${encodeURIComponent(id)}`, { scroll: false })
      }}
      className="h-4 w-4 accent-[var(--color-accent)]"
    />
  )
}
