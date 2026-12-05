import Link from 'next/link'
import { redirect } from 'next/navigation'
import PageFrame from '@/components/model-lab/frame/PageFrame'
import { PanelViewSwitch } from '@/components/model-lab/panel-board/PanelControls'
import { BuildView, TodayView, anchorOf, type Member } from '@/components/model-lab/panel-board/PanelViews'
import Problem from '@/components/model-lab/Problem'
import { BeingBuiltCell } from '@/components/ui/BeingBuilt'
import { buttonClass } from '@/components/ui/Button'
import StatePrompt from '@/components/ui/StatePrompt'
import { jobName as plainJobName } from '@/lib/model-lab/compare'
import { labContext, load } from '@/lib/model-lab/context'
import { LAB_NAV, labHref } from '@/lib/model-lab/ia'
import { isModelId } from '@/lib/model-lab/models'
import { modelRow } from '@/lib/model-lab/models-view'

export const metadata = { title: 'New panel' }
export const dynamic = 'force-dynamic'

/*
 * A panel built from member 1 (round-3 PanelBuild, and PanelToday with `?view=today`). No
 * panel can be saved yet, so this is the panel before its first save: who can join it
 * (BE-42 who-can-join with `model_id`), its members and rule, and today's preview. Reads,
 * each once: models (member 1), theses (member 1's own run), capabilities (job names) and
 * who can join.
 */
export default async function PanelPage({ searchParams }: { searchParams: Promise<{ model?: string | string[]; view?: string | string[] }> }) {
  const { source } = await labContext()
  const params = await searchParams
  const view = params.view === 'today' ? 'today' : 'build'
  const requested = typeof params.model === 'string' && isModelId(params.model) ? params.model : null
  const models = await load(() => source.listModels())
  const path = { steps: [{ label: LAB_NAV.models, href: labHref.models() }, { label: 'New panel' }] }
  if (!models.ok) {
    if (models.error.code === 'forbidden') {
      return (
        <PageFrame title="New panel" path={path}>
          <StatePrompt id="lab.models.locked" actions={(c) => <Link href={labHref.home()} className={buttonClass({ size: 'sm' })}>{c.primary}</Link>} />
        </PageFrame>
      )
    }
    return <Problem error={models.error} back={{ href: labHref.models(), label: LAB_NAV.models }} />
  }
  const chosen = models.data.find((m) => m.id === requested) ?? null
  if (!chosen) {
    // Member 1 is one of the viewer's kept models: without one, the panel starts from the newest.
    const first = models.data.find((m) => m.standing) ?? models.data[0]
    if (!first) redirect(labHref.models())
    redirect(labHref.panelBuild(first.id, view === 'today' ? 'today' : undefined))
  }
  const [theses, caps, join] = await Promise.all([
    load(() => source.listTheses()),
    load(() => source.capabilities()),
    load(() => source.panelJoin(chosen.id)),
  ])
  const names = new Map(caps.ok ? caps.data.jobs.map((j) => [j.id, j.name]) : [])
  const jobName = (job: string | null) => (job ? names.get(job) ?? plainJobName(job) : 'Job not recorded')
  const row = modelRow(chosen, theses.ok ? theses.data.find((t) => t.id === chosen.thesisId) : undefined, undefined)
  const member: Member = { id: chosen.id, statement: chosen.statement, keptAt: chosen.kept.keptAt, kind: row.kind, family: row.family }
  const anchor = join.ok ? anchorOf(join.data) : null
  return (
    <PageFrame
      title="New panel"
      path={path}
      actions={<BeingBuiltCell subject={view === 'today' ? 'Preview date' : 'Panel status'} width={176} height={24} element={view === 'today' ? 'panel-today.preview-stamp' : 'panel-build.status'} />}
    >
      <div className="space-y-7">
        <PanelViewSwitch value={view} />
        {!join.ok && join.error.code !== 'not-found' ? <Problem error={join.error} surface="inline" /> : null}
        {view === 'today' ? (
          <TodayView member={member} anchor={anchor} buildHref={labHref.panelBuild(chosen.id)} />
        ) : (
          <BuildView member={member} anchor={anchor} jobName={jobName} />
        )}
      </div>
    </PageFrame>
  )
}
