'use client'

import { useEffect, useRef, type ReactNode } from 'react'

/**
 * The windows' pictures are lazy, so that only the theme and size in use are ever asked for. This asks for
 * those once the first screen is up, so that no window is reached before its page.
 */
export default function PicturesReady({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    for (const picture of ref.current?.querySelectorAll('img') ?? []) {
      if (picture.getClientRects().length) picture.loading = 'eager'
    }
  }, [])

  return <div ref={ref}>{children}</div>
}
