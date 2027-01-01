import { permanentRedirect, redirect } from 'next/navigation'
import { companySignalsHref } from '@/lib/instruments/href'
import { SIGNALS_PUBLISHED } from '@/lib/signals-publication'

/** An old path: the Signals tab once published (permanently), the overview until then. */
export default async function LegacySignalHistoryPage({
  params,
}: {
  params: Promise<{ ticker: string }>
}) {
  const { ticker } = await params
  if (SIGNALS_PUBLISHED) permanentRedirect(companySignalsHref(ticker))
  redirect(companySignalsHref(ticker))
}
