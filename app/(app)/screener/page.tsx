import type { Metadata } from 'next'
import Link from 'next/link'
import StatePrompt from '@/components/ui/StatePrompt'
import { buttonClass } from '@/components/ui/Button'

/**
 * Signals are not published (`SIGNALS_PUBLISHED` in lib/signals-publication.ts); the
 * route stays out of the index (see tests/faq-content.test.ts).
 */

export const metadata: Metadata = {
  title: 'Signals',
  description: 'Signals aren’t published yet. Company rankings are open now.',
  robots: { index: false, follow: true },
}

export default function SignalsPage() {
  return (
    <StatePrompt
      id="signals.unpublished"
      actions={(copy) => (
        <Link href="/picks/long-term" data-analytics-id="signals_rankings" className={buttonClass({ variant: 'primary' })}>
          {copy.primary}
        </Link>
      )}
    />
  )
}
