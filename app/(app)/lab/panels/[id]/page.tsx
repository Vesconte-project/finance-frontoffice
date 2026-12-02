import AlertsTab from '@/components/model-lab/panel/AlertsTab'
import EvidenceTab from '@/components/model-lab/panel/EvidenceTab'
import ModelsTab from '@/components/model-lab/panel/ModelsTab'
import TodayTab from '@/components/model-lab/panel/TodayTab'
import LabPath from '@/components/model-lab/LabPath'
import PipelineSteps from '@/components/model-lab/PipelineSteps'
import Problem from '@/components/model-lab/Problem'
import { Tag } from '@/components/model-lab/ui'
import { labContext, load } from '@/lib/model-lab/context'
import { ModelLabError } from '@/lib/model-lab/contract'
import { isUuid } from '@/lib/model-lab/validate'
import { labHref } from '@/lib/model-lab/ia'

export const dynamic = 'force-dynamic'

const BACK = { href: labHref.panels(), label: 'All panels' }

/** One block of the panel page, in its fixed place, with its own heading. */
function Block({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-heading`} className="scroll-mt-24 space-y-3">
      <h2 id={`${id}-heading`} className="text-section-title text-content-primary">{title}</h2>
      {children}
    </section>
  )
}

/**
 * A panel is one scrolling page (IA 2.6): flags today, members and rule, the replay's
 * evidence, then its schedule and triggers, and at Full depth how it was calculated.
 * The blocks are the former tabs' contents as built (the panels unit owns them); the
 * page only puts them in order. Panels are not in the Lab bar until they have a
 * backend (plan decision 8).
 */
export default async function PanelPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!isUuid(id)) return <Problem error={new ModelLabError('not-found')} back={BACK} />
  const { source, depth, viewer } = await labContext()
  const panel = await load(() => source.getPanel(id))
  if (!panel.ok) return <Problem error={panel.error} back={BACK} />

  const lineage = depth === 'lab' && viewer.role === 'admin'
  const [today, evidence, alerts, view] = await Promise.all([
    load(() => source.panelToday(id)),
    load(() => source.panelEvidence(id)),
    load(() => source.panelAlerts(id)),
    lineage ? load(() => source.adminPipeline('panel')) : Promise.resolve(null),
  ])

  return (
    <div className="space-y-6">
      <LabPath root={{ label: 'Panels', href: labHref.panels() }} steps={[{ label: panel.data.name }]} />
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2"><Tag>{panel.data.members.length} models</Tag><Tag>{panel.data.status === 'watching' ? 'Scheduled' : 'Paused'}</Tag></div>
        <h1 className="text-page-title text-content-primary">{panel.data.name}</h1>
        <ul className="flex flex-wrap gap-1.5" aria-label="Stocks">
          {panel.data.assets.map((a) => <li key={a} className="rounded border border-[var(--line)] px-1.5 py-0.5 font-mono text-[11px] text-content-secondary">{a}</li>)}
        </ul>
      </div>
      <Block id="flags" title="Flags today">
        {today.ok ? <TodayTab panel={panel.data} today={today.data} /> : <Problem error={today.error} surface="inline" />}
      </Block>
      <Block id="members" title="Members and rule">
        <ModelsTab panel={panel.data} />
      </Block>
      <Block id="evidence" title="Replay">
        {evidence.ok ? <EvidenceTab evidence={evidence.data} /> : <Problem error={evidence.error} surface="inline" />}
      </Block>
      <Block id="schedule" title="Schedule and triggers">
        {alerts.ok ? <AlertsTab panel={panel.data} replays={alerts.data.replays} /> : <Problem error={alerts.error} surface="inline" />}
      </Block>
      {view ? (
        <Block id="lineage" title="How it was calculated">
          {view.ok ? <PipelineSteps view={view.data} /> : <Problem error={view.error} surface="inline" />}
        </Block>
      ) : null}
    </div>
  )
}
