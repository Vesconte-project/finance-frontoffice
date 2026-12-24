import Link from 'next/link'
import { redirect } from 'next/navigation'
import PageFrame from '@/components/model-lab/frame/PageFrame'
import { PanelViewSwitch } from '@/components/model-lab/panel-board/PanelControls'
import { BUILD_PARTS, BUILD_PART_NAME, BuildView, TODAY_PARTS, TODAY_PART_NAME, TodayView, anchorOf, type Member } from '@/components/model-lab/panel-board/PanelViews'
import PhoneParts from '@/components/model-lab/phone/PhoneParts'
import { phonePart } from '@/lib/model-lab/phone'
import { PREVIEW_NOT_SERVED } from '@/lib/model-lab/daily'
import { formatFullDay } from '@/lib/format-date'
import Problem from '@/components/model-lab/Problem'
import { BeingBuiltCell } from '@/components/ui/BeingBuilt'
import { buttonClass } from '@/components/ui/Button'
import StatePrompt from '@/components/ui/StatePrompt'
import { jobName as plainJobName } from '@/lib/model-lab/compare'
import { labContext, load } from '@/lib/model-lab/context'
import { LAB_NAV, labHref } from '@/lib/model-lab/ia'
import { isModelId } from '@/lib/model-lab/models'
import { modelRow } from '@/lib/model-lab/models-view'
import { surfaceMetadata } from '@/lib/surface-access'

export async function generateMetadata() {
  return surfaceMetadata('/lab/models/panel', { title: 'Unsaved panel' })
}

/** No panel can be saved yet: the title says so, and stays apart from the legacy builder's "New panel". */
const TITLE = 'Unsaved panel'
export const dynamic = 'force-dynamic'

/*
 * A panel built from member 1 (round-3 PanelBuild, and PanelToday with `?view=today`). No
 * panel can be saved yet, so this is the panel before its first save: who can join it
 * (BE-42 who-can-join with `model_id`), its members and rule, and today's preview. Reads,
 * each once: models (member 1), theses (member 1's own run), capabilities (job names) and
 * who can join.
 */
export default async function PanelPage({ searchParams }: { searchParams: Promise<{ model?: string | string[]; view?: string | string[]; part?: string | string[] }> }) {
  const { source } = await labContext()
  const params = await searchParams
  const view = params.view === 'today' ? 'today' : 'build'
  const requested = typeof params.model === 'string' && isModelId(params.model) ? params.model : null
  const models = await load(() => source.listModels())
  const path = { steps: [{ label: LAB_NAV.models, href: labHref.models() }, { label: TITLE }] }
  if (!models.ok) {
    if (models.error.code === 'forbidden') {
      return (
        <PageFrame title={TITLE} path={path}>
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
    // A phone part asked for (`?part=`) is kept across the redirect.
    const parts: readonly string[] = view === 'today' ? TODAY_PARTS : BUILD_PARTS
    const part = typeof params.part === 'string' && parts.includes(params.part) ? `&part=${params.part}` : ''
    redirect(`${labHref.panelBuild(first.id, view === 'today' ? 'today' : undefined)}${part}`)
  }
  const [theses, caps, join, previewRead] = await Promise.all([
    load(() => source.listTheses()),
    load(() => source.capabilities()),
    load(() => source.panelJoin(chosen.id)),
    view === 'today' ? load(() => source.panelPreview(chosen.id)) : Promise.resolve(null),
  ])
  const preview = previewRead?.ok ? previewRead.data : PREVIEW_NOT_SERVED
  const names = new Map(caps.ok ? caps.data.jobs.map((j) => [j.id, j.name]) : [])
  const jobName = (job: string | null) => (job ? names.get(job) ?? plainJobName(job) : 'Job not recorded')
  const row = modelRow(chosen, theses.ok ? theses.data.find((t) => t.id === chosen.thesisId) : undefined, undefined)
  const member: Member = { id: chosen.id, statement: chosen.statement, keptAt: chosen.kept.keptAt, kind: row.kind, family: row.family }
  const anchor = join.ok ? anchorOf(join.data) : null
  return (
    <PageFrame
      title={TITLE}
      path={path}
      actions={
        view === 'today' && preview.asOf ? (
          <span className="inline-flex h-6 items-center font-mono text-[13px] text-content-secondary" data-board-element="panel-today.preview-stamp">● Preview · {formatFullDay(preview.asOf)}</span>
        ) : (
          <BeingBuiltCell subject={view === 'today' ? 'Preview date' : 'Panel status'} width={176} height={24} element={view === 'today' ? 'panel-today.preview-stamp' : 'panel-build.status'} />
        )
      }
    >
      <div className="space-y-7">
        <PanelViewSwitch value={view} />
        {!join.ok && join.error.code !== 'not-found' ? <Problem error={join.error} surface="inline" /> : null}
        {view === 'today' ? (
          <>
            <PhoneParts parts={TODAY_PARTS} labels={TODAY_PART_NAME} value={phonePart(TODAY_PARTS, params.part)} ariaLabel="Part of the preview" />
            <TodayView member={member} anchor={anchor} preview={preview} buildHref={labHref.panelBuild(chosen.id)} part={phonePart(TODAY_PARTS, params.part)} />
          </>
        ) : (
          <>
            <PhoneParts parts={BUILD_PARTS} labels={BUILD_PART_NAME} value={phonePart(BUILD_PARTS, params.part)} ariaLabel="Part of the panel" />
            <BuildView member={member} anchor={anchor} jobName={jobName} part={phonePart(BUILD_PARTS, params.part)} />
          </>
        )}
      </div>
    </PageFrame>
  )
}
