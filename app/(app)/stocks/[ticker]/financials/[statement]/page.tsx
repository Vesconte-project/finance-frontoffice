import { permanentRedirect } from 'next/navigation'
import { companyHref } from '@/lib/instruments/href'

export default async function LegacyFinancialsPage({
  params,
}: {
  params: Promise<{ ticker: string; statement: string }>
}) {
  const { ticker, statement } = await params
  void statement
  permanentRedirect(companyHref(ticker, 'financials'))
}
