import type { Metadata } from 'next'
import Link from 'next/link'
import { buttonClass } from '@/components/ui/Button'
import PromptPanel from '@/components/ui/PromptPanel'
import { brandedTitle } from '@/lib/page-title'
import { stateCopy } from '@/lib/state-copy'

export const metadata: Metadata = {
  title: { absolute: brandedTitle('Not found') },
  robots: { index: false, follow: false },
}

/*
 * Every notFound() of a page or layout inside the app shell. It renders in place of the page,
 * under the shell already there, so it brings no header and no `main` of its own.
 */
export default function PageNotFound() {
  const copy = stateCopy('route.not-found')
  return (
    <PromptPanel
      surface="page"
      status={copy.status}
      statusLabel={copy.statusLabel}
      title={copy.title}
      description={copy.description}
      actions={<Link href="/" className={buttonClass({ variant: 'primary', size: 'md' })}>{copy.primary}</Link>}
    />
  )
}
