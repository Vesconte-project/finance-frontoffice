'use client'

import { useEffect } from 'react'
import { LINK_SCRIPT, takePreparedLink } from '@/lib/model-lab/draft-link'

/**
 * Where a prepared test may arrive while they are open to the reader: `/lab/new`, and the sign-in on
 * the way there. The inline script takes the test out of the address while the browser reads the page.
 * One reached from inside the site runs no inline script, and a link opened over the page loads
 * nothing: the effect covers both. The script's type is Next's own pattern for one that only the
 * server's HTML runs (docs: preventing flash before hydration).
 */
export default function PreparedLink() {
  useEffect(() => {
    takePreparedLink()
    window.addEventListener('hashchange', takePreparedLink)
    return () => window.removeEventListener('hashchange', takePreparedLink)
  }, [])
  return <script type={typeof window === 'undefined' ? 'text/javascript' : 'text/plain'} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: LINK_SCRIPT }} />
}
