import LabPath from '@/components/model-lab/LabPath'
import PanelBuilder from '@/components/model-lab/PanelBuilder'
import Problem from '@/components/model-lab/Problem'
import { labContext, load } from '@/lib/model-lab/context'
import { LAB_TITLE, labHref } from '@/lib/model-lab/ia'
import { surfaceMetadata } from '@/lib/surface-access'

export async function generateMetadata() {
  return surfaceMetadata('/lab/panels/new', { title: 'New panel' })
}
export const dynamic = 'force-dynamic'

export default async function NewPanelPage({ searchParams }: { searchParams: Promise<{ models?: string }> }) {
  const { models } = await searchParams
  const { source } = await labContext()
  const library = await load(() => source.libraryModels())
  if (!library.ok) return <Problem error={library.error} back={{ href: labHref.panels(), label: 'All panels' }} />
  const preselected = (models ?? '').split(',').filter(Boolean).slice(0, 6)
  return (
    <div className="space-y-6">
      <LabPath root={{ label: LAB_TITLE, href: labHref.home() }} steps={[{ label: 'Panels', href: labHref.panels() }, { label: 'New panel' }]} />
      <h1 className="text-page-title text-content-primary">New panel</h1>
      <PanelBuilder library={library.data} preselected={preselected} watchlist={[]} />
    </div>
  )
}
