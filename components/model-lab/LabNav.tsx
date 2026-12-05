'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { offersChoice } from '@/lib/choice'
import { labNavFor } from '@/lib/model-lab/ia'
import { cn } from '@/lib/utils'

/**
 * The Lab's built places in one quiet line above every Lab page (round-3 HomeMap): Lab home ·
 * New thesis · Models, with Review for admins (Runs and Feature Lab join when built; New
 * thesis is the title action on the home, so the line omits it there). It sits where the
 * boards put the "Model Lab" path, in caption type; it is not a tab row, so the page's own
 * tab row (a run's Overview and Checks) stays the only one on screen. The current place is
 * in ink with `aria-current`. It renders only when there is a choice (FV-29).
 */
export default function LabNav({ admin }: { admin: boolean }) {
  const path = usePathname() ?? ''
  const items = labNavFor(admin, path)
  if (!offersChoice(items)) return null
  return (
    <nav aria-label="Model Lab" className="mb-4 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      <ul className="flex items-center gap-x-5 whitespace-nowrap text-caption">
        {items.map((item) => {
          const active = item.match(path)
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'inline-flex min-h-11 items-center underline-offset-4 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] sm:min-h-8',
                  active ? 'font-medium text-content-primary' : 'text-content-muted hover:text-content-primary hover:underline'
                )}
              >
                {item.label}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
