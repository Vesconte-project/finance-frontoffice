import { permanentRedirect } from 'next/navigation'
import { companyHref } from '@/lib/instruments/href'

export default async function LegacyHoldingsDividendsPage({
  params,
}: {
  params: Promise<{ ticker: string }>
}) {
  const { ticker } = await params
  permanentRedirect(companyHref(ticker, 'fundamentals'))
}
