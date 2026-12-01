import { permanentRedirect } from 'next/navigation'

type LegacyAiResearchPageProps = {
  params: Promise<{ id: string }>
}

/** The old address of a saved run; the run now lives under Saved research. */
export default async function LegacyAiResearchPage({ params }: LegacyAiResearchPageProps) {
  const { id } = await params
  permanentRedirect(`/dashboard/research/${encodeURIComponent(id)}`)
}
