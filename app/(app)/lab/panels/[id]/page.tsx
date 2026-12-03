import AlertsTab from '@/components/model-lab/panel/AlertsTab'
import EvidenceTab from '@/components/model-lab/panel/EvidenceTab'
import ModelsTab from '@/components/model-lab/panel/ModelsTab'
import TodayTab from '@/components/model-lab/panel/TodayTab'
import DepthSwitch from '@/components/model-lab/DepthSwitch'
import LabPath from '@/components/model-lab/LabPath'
import PipelineSteps from '@/components/model-lab/PipelineSteps'
import Problem from '@/components/model-lab/Problem'
import { NeededMark } from '@/components/model-lab/alerts/marks'
import { ModelNumber, StatusMark } from '@/components/model-lab/panel/PanelMarks'
import { RULE_NAME } from '@/lib/model-lab/conditions'
import { labContext, load } from '@/lib/model-lab/context'
import { ModelLabError } from '@/lib/model-lab/contract'
import { isUuid } from '@/lib/model-lab/validate'
import { LAB_TITLE, labHref } from '@/lib/model-lab/ia'

export const dynamic = 'force-dynamic'

const BACK = { href: labHref.panels(), label: 'All panels' }

/** One block of the panel page, in its fixed place, with its own heading and an optional control beside it. */
function Block({ id, title, aside, children }: { id: string; title: string; aside?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-heading`} className="scroll-mt-24 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h2 id={`${id}-heading`} className="text-section-title text-content-primary">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  )
}

/**
 * A panel is one scrolling page (IA 2.6): flags today, members and rule, the replay's
 * evidence, then its schedule and triggers, and for admins how it was calculated:
 * the block's header holds the detail switch (FV-29) and its steps show at Full.
 * The blocks are the former tabs' contents as built (the panels unit owns them); the
 * page only puts them in order. Panels are not in the tab row until they have a
 * backend (plan decision 8).
 */
export default async function PanelPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!isUuid(id)) return <Problem error={new ModelLabError('not-found')} back={BACK} />
  const { source, depth, viewer } = await labContext()
  const panel = await load(() => source.getPanel(id))
  if (!panel.ok) return <Problem error={panel.error} back={BACK} />

  const admin = viewer.role === 'admin'
  const lineage = depth === 'lab' && admin
  const [today, evidence, alerts, view] = await Promise.all([
    load(() => source.panelToday(id)),
    load(() => source.panelEvidence(id)),
    load(() => source.panelAlerts(id)),
    lineage ? load(() => source.adminPipeline('panel')) : Promise.resolve(null),
  ])

  const p = panel.data
  const n = p.members.length
  return (
    <div className="space-y-6">
      <LabPath root={{ label: LAB_TITLE, href: labHref.home() }} steps={[{ label: 'Panels', href: labHref.panels() }, { label: panel.data.name }]} />
      <header className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
          <h1 className="text-page-title text-content-primary">{p.name}</h1>
          <StatusMark status={p.status} />
        </div>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-caption text-content-muted">
          {p.rule === 'agree' ? (
            <span className="inline-flex items-center gap-2">Agreement needed <NeededMark needed={p.agreementNeeded} of={n} /></span>
          ) : (
            <span>Rule <span className="text-content-primary">{RULE_NAME[p.rule]}</span></span>
          )}
          <span>Hold <span className="font-mono tabular-nums text-content-primary">{p.holdDays}</span> {p.holdDays === 1 ? 'day' : 'days'}</span>
          <ul className="flex flex-wrap gap-1.5" aria-label={`${p.assets.length} stocks`}>
            {p.assets.map((a) => <li key={a} className="rounded border border-[var(--line)] px-1.5 py-0.5 font-mono text-[11px] text-content-secondary">{a}</li>)}
          </ul>
        </div>
        <ol className="flex flex-wrap gap-x-5 gap-y-1.5" aria-label={`${n} models`}>
          {p.members.map((m, i) => (
            <li key={m.id} className="inline-flex items-center gap-1.5 text-body-sm text-content-primary"><ModelNumber n={i + 1} size="sm" />{m.name}</li>
          ))}
        </ol>
      </header>
      <Block id="flags" title="Flags today">
        {today.ok ? <TodayTab panel={panel.data} today={today.data} /> : <Problem error={today.error} surface="inline" />}
      </Block>
      <Block id="members" title="Members and rule">
        <ModelsTab panel={panel.data} />
      </Block>
      <Block id="evidence" title="Replay">
        {evidence.ok ? <EvidenceTab panel={panel.data} evidence={evidence.data} /> : <Problem error={evidence.error} surface="inline" />}
      </Block>
      <Block id="schedule" title="Schedule and triggers">
        {alerts.ok ? <AlertsTab panel={panel.data} replays={alerts.data.replays} /> : <Problem error={alerts.error} surface="inline" />}
      </Block>
      {admin ? (
        <Block id="lineage" title="How it was calculated" aside={<DepthSwitch depth={depth} lab />}>
          {view ? (view.ok ? <PipelineSteps view={view.data} /> : <Problem error={view.error} surface="inline" />) : <p className="text-caption text-content-muted" data-full-only="">Details show at Full.</p>}
        </Block>
      ) : null}
    </div>
  )
}
