'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { LAB_BASE, LAB_NAV, labHref } from '@/lib/model-lab/ia'
import { cn } from '@/lib/utils'

type NavItem = { href: string; label: string; match: (path: string) => boolean }

/**
 * The Lab's one tab row: its collections, nothing else (IA 2.2). Only collections
 * with a backend are listed (plan decision 8): Theses, and Review for admins. Alerts
 * is a site place and New thesis is an action, so neither is a tab. Objects (a
 * thesis, a run) have a path and a single page, never a second row of tabs.
 */
export default function LabNav({ admin }: { admin: boolean }) {
  const path = usePathname() ?? ''
  const review = labHref.review()
  const items: NavItem[] = [
    // Panels are not a collection in the bar yet (decision 8), so no tab is lit on them (critic F6).
    { href: labHref.home(), label: LAB_NAV.theses, match: (p) => (p === LAB_BASE || p.startsWith(`${LAB_BASE}/`)) && !p.startsWith(review) && !p.startsWith(labHref.panels()) },
    ...(admin ? [{ href: review, label: LAB_NAV.review, match: (p: string) => p.startsWith(review) }] : []),
  ]
  return (
    <nav aria-label="Model Lab" className="flex items-center gap-4 overflow-x-auto sm:gap-5 whitespace-nowrap [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {items.map((item) => {
        const active = item.match(path)
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'inline-flex h-11 items-center border-b-2 text-label-sm transition-colors focus-visible:outline-2 focus-visible:outline-[var(--accent)]',
              active ? 'border-[var(--color-accent)] font-semibold text-content-primary' : 'border-transparent text-content-secondary hover:text-content-primary'
            )}
          >
            {item.label}
          </Link>
        )
      })}
    </nav>
  )
}
