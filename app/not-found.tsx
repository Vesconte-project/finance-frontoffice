import type { Metadata } from 'next'
import Link from 'next/link'
import AppLayout from '@/app/(app)/layout'
import { buttonClass } from '@/components/ui/Button'
import PromptPanel from '@/components/ui/PromptPanel'
import { brandedTitle } from '@/lib/page-title'
import { stateCopy } from '@/lib/state-copy'

export const metadata: Metadata = {
  title: { absolute: brandedTitle('Not found') },
  robots: { index: false, follow: false },
}

/*
 * Every address with no page, and every notFound(). It renders inside the
 * root layout only, so it borrows the app shell for the site header: a reader
 * who followed a dead link keeps search and the menus.
 */
export default function NotFound() {
  const copy = stateCopy('route.not-found')
  return (
    <AppLayout>
      <PromptPanel
        surface="page"
        status={copy.status}
        statusLabel={copy.statusLabel}
        title={copy.title}
        description={copy.description}
        actions={<Link href="/" className={buttonClass({ variant: 'primary', size: 'md' })}>{copy.primary}</Link>}
      />
    </AppLayout>
  )
}
