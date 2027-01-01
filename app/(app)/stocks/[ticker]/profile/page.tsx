import { permanentRedirect } from 'next/navigation'
import { companyHref } from '@/lib/instruments/href'

/** Profile was renamed Business (Spec "Página de ticker — leitura em camadas V1"). */
export default async function LegacyProfilePage({ params }: { params: Promise<{ ticker: string }> }) {
  const { ticker } = await params
  permanentRedirect(companyHref(ticker, 'business'))
}
