import Link from 'next/link'
import { NeededMark } from '@/components/model-lab/alerts/marks'
import AlertsTab from '@/components/model-lab/panel/AlertsTab'
import EvidenceTab from '@/components/model-lab/panel/EvidenceTab'
import ModelsTab from '@/components/model-lab/panel/ModelsTab'
import { ModelNumber, StatusMark } from '@/components/model-lab/panel/PanelMarks'
import TodayTab from '@/components/model-lab/panel/TodayTab'
import PipelineSteps from '@/components/model-lab/PipelineSteps'
import Problem from '@/components/model-lab/Problem'
import Tabs, { type TabItem } from '@/components/ui/Tabs'
import { RULE_NAME } from '@/lib/model-lab/conditions'
import { labContext, load } from '@/lib/model-lab/context'
import { ModelLabError } from '@/lib/model-lab/contract'
import { isUuid } from '@/lib/model-lab/validate'

export const dynamic = 'force-dynamic'

type TabKey = 'today' | 'models' | 'evidence' | 'alerts' | 'lineage'
const BACK = { href: '/models/panels', label: 'All panels' }

export default async function PanelPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  const { id } = await params
  const { tab: requested } = await searchParams
  if (!isUuid(id)) return <Problem error={new ModelLabError('not-found')} back={BACK} />
  const { source, depth, viewer } = await labContext()
  const panel = await load(() => source.getPanel(id))
  if (!panel.ok) return <Problem error={panel.error} back={BACK} />

  const lineage = depth === 'lab' && viewer.role === 'admin'
  const tabs: (TabItem & { key: TabKey })[] = [
    { key: 'today', label: 'Today', href: `/models/panels/${id}` },
    { key: 'models', label: 'Models and rule', href: `/models/panels/${id}?tab=models` },
    { key: 'evidence', label: 'Evidence', href: `/models/panels/${id}?tab=evidence` },
    { key: 'alerts', label: 'Alerts', href: `/models/panels/${id}?tab=alerts` },
    ...(lineage ? [{ key: 'lineage' as const, label: 'How it was calculated', href: `/models/panels/${id}?tab=lineage` }] : []),
  ]
  const active: TabKey = tabs.some((t) => t.key === requested) ? (requested as TabKey) : 'today'

  // A tab whose read fails keeps the panel's header and tabs: the state takes the tab's place.
  let body: React.ReactNode
  if (active === 'today') {
    const today = await load(() => source.panelToday(id))
    body = today.ok ? <TodayTab panel={panel.data} today={today.data} /> : <Problem error={today.error} surface="inline" />
  } else if (active === 'models') {
    body = <ModelsTab panel={panel.data} />
  } else if (active === 'evidence') {
    const evidence = await load(() => source.panelEvidence(id))
    body = evidence.ok ? <EvidenceTab panel={panel.data} evidence={evidence.data} /> : <Problem error={evidence.error} surface="inline" />
  } else if (active === 'alerts') {
    const alerts = await load(() => source.panelAlerts(id))
    body = alerts.ok ? <AlertsTab panel={panel.data} replays={alerts.data.replays} /> : <Problem error={alerts.error} surface="inline" />
  } else {
    const view = await load(() => source.adminPipeline('panel'))
    body = view.ok ? <PipelineSteps view={view.data} /> : <Problem error={view.error} surface="inline" />
  }

  const p = panel.data
  const n = p.members.length
  return (
    <div className="space-y-6">
      <Link href="/models/panels" className="inline-flex min-h-6 items-center text-label-sm text-content-secondary hover:text-content-primary">← All panels</Link>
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
      <Tabs items={tabs} activeKey={active} variant="underline" />
      {body}
    </div>
  )
}
