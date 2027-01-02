import { useMemo, useState, useSyncExternalStore } from 'react'
import { usePathname } from 'next/navigation'
import { readPageFacts, subscribeJumpState } from '@/components/arrival/jump-trail'
import { ASSISTANT_PAGES, type PageNow } from './pages'

/** The page on screen as its description has it, or the last one that had any, no longer `shown`. */
export function usePage(): { page: PageNow | null; shown: boolean } {
  const pathname = usePathname() ?? ''
  const facts = useSyncExternalStore(subscribeJumpState, readPageFacts)
  const here = useMemo(() => ASSISTANT_PAGES.find(({ address }) => address.test(pathname))?.read(pathname, facts) ?? null, [pathname, facts])
  const [last, setLast] = useState(here)
  if (here && here !== last) setLast(here)
  return { page: here ?? last, shown: here !== null }
}
