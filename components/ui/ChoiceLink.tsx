'use client'

import type { ComponentProps } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useAddedChoice } from '@/hooks/useAddedChoice'

/**
 * A link that only changes a choice of the page it is on: pressed while another choice is on its way, it is added to it. It is a whole
 * address all the same, for a new tab and without scripts, and one that leads to another page is followed as any other.
 * `from`: the address that `href` was made from, where that is not the page's own.
 */
export default function ChoiceLink({ from, ...props }: Omit<ComponentProps<typeof Link>, 'href' | 'onNavigate'> & { href: string; from?: string }) {
  const { href, replace, scroll } = props, pathname = usePathname(), [, choose] = useAddedChoice(from)
  return (
    <Link {...props} onNavigate={(event) => {
      if (href.split(/[?#]/)[0] !== pathname || href.includes('#')) return
      event.preventDefault()
      choose(href, replace ? null : scroll === false ? 'here' : 'top')
    }} />
  )
}
