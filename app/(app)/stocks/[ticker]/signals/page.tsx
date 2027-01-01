import { notFound, redirect } from 'next/navigation'
import { companySignalsHref } from '@/lib/instruments/href'
import { SIGNALS_PUBLISHED } from '@/lib/signals-publication'

/**
 * Signals aren't published (`lib/signals-publication.ts`), so the tab is hidden and
 * its URL opens the company overview. Publishing Signals builds this page.
 */
export default async function TickerSignalsPage({ params }: { params: Promise<{ ticker: string }> }) {
  const { ticker } = await params
  if (!SIGNALS_PUBLISHED) redirect(companySignalsHref(ticker))
  notFound()
}
