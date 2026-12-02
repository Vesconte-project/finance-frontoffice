'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'

type NavItem = { href: string; label: string; count?: number; match: (path: string) => boolean }

export default function LabNav({ unread, admin }: { unread: number; admin: boolean }) {
  const path = usePathname() ?? ''
  const items: NavItem[] = [
    { href: '/models', label: 'Theses', match: (p) => p === '/models' || p.startsWith('/models/theses') || p.startsWith('/models/tests') || p.startsWith('/models/compare') },
    { href: '/models/panels', label: 'Panels', match: (p) => p.startsWith('/models/panels') },
    { href: '/models/alerts', label: 'Alerts', count: unread, match: (p) => p.startsWith('/models/alerts') },
    { href: '/models/new', label: 'New test', match: (p) => p.startsWith('/models/new') || p.startsWith('/models/runs') },
    ...(admin ? [{ href: '/models/admin', label: 'Admin', match: (p: string) => p.startsWith('/models/admin') }] : []),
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
            // The unread count reads as "Alerts (3)"; on screen it is a small accent figure.
            aria-label={item.count ? `${item.label} (${item.count})` : undefined}
            className={cn(
              'inline-flex h-11 items-center gap-1.5 border-b-2 text-label-sm transition-colors focus-visible:outline-2 focus-visible:outline-[var(--accent)]',
              active ? 'border-[var(--color-accent)] font-semibold text-content-primary' : 'border-transparent text-content-secondary hover:text-content-primary'
            )}
          >
            {item.label}
            {item.count ? (
              <b aria-hidden="true" className="inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-[4px] border border-[var(--accent)] px-1 font-mono text-[11px] font-medium leading-none tabular-nums text-content-primary">
                {item.count}
              </b>
            ) : null}
          </Link>
        )
      })}
    </nav>
  )
}
