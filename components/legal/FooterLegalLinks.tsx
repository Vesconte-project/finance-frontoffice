'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type { LegalLanguage } from '@/lib/legal/types'

/** The footer's legal documents. A page under `/pt` lists the Portuguese ones, every other page the English ones. */
export default function FooterLegalLinks({ links, rowClassName, linkClassName }: {
  links: Record<LegalLanguage, readonly { label: string; href: string }[]>
  rowClassName: string
  linkClassName: string
}) {
  const portuguese = /^\/pt(\/|$)/.test(usePathname() ?? '') && links.pt.length > 0
  return (
    <nav aria-label="Legal" lang={portuguese ? 'pt' : undefined} className={rowClassName}>
      {(portuguese ? links.pt : links.en).map(({ label, href }) => (
        <Link key={href} href={href} className={linkClassName}>{label}</Link>
      ))}
    </nav>
  )
}
