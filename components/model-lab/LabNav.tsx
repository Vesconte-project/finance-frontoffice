'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { offersChoice } from '@/lib/choice'
import { labNavItems } from '@/lib/model-lab/ia'
import { cn } from '@/lib/utils'

/**
 * The Lab's tab row: its collections, nothing else (IA 2.2). It renders only when
 * there is a choice (design-system.md, "Navigation"; FV-29): today that is admins,
 * with Theses · Review. Everyone else sees no tab row; the page title says where
 * they are. Alerts is a site place and New thesis an action, so neither is a tab,
 * and the detail switch sits on the blocks it changes, never here.
 */
export default function LabNav({ admin }: { admin: boolean }) {
  const path = usePathname() ?? ''
  const items = labNavItems(admin)
  if (!offersChoice(items)) return null
  return (
    <nav aria-label="Model Lab" className="mb-6 flex items-center gap-4 overflow-x-auto whitespace-nowrap border-b border-[var(--line)] sm:gap-5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {items.map((item) => {
        const active = item.match(path)
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              '-mb-px inline-flex h-11 items-center border-b-2 text-label-sm transition-colors focus-visible:outline-2 focus-visible:outline-[var(--accent)]',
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
