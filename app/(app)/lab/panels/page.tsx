import Link from 'next/link'
import { NeededMark } from '@/components/model-lab/alerts/marks'
import { ModelNumber, StatusMark } from '@/components/model-lab/panel/PanelMarks'
import LabPath from '@/components/model-lab/LabPath'
import Problem from '@/components/model-lab/Problem'
import { PageTitle } from '@/components/model-lab/ui'
import { buttonClass } from '@/components/ui/Button'
import PromptPanel from '@/components/ui/PromptPanel'
import { RULE_NAME } from '@/lib/model-lab/conditions'
import type { PanelSummary } from '@/lib/model-lab/contract'
import { labContext, load } from '@/lib/model-lab/context'
import { LAB_TITLE, labHref } from '@/lib/model-lab/ia'
import { stateCopy } from '@/lib/state-copy'
import { surfaceMetadata } from '@/lib/surface-access'

export async function generateMetadata() {
  return surfaceMetadata('/lab/panels', { title: 'Panels' })
}
export const dynamic = 'force-dynamic'

const STOCKS_SHOWN = 8

function PanelCard({ panel }: { panel: PanelSummary }) {
  const n = panel.members.length
  const more = panel.assets.length - STOCKS_SHOWN
  return (
    <Link
      href={labHref.panel(panel.id)}
      className="group flex h-full flex-col gap-4 rounded-md border border-[var(--line)] bg-[var(--surface)] p-5 hover:border-[var(--line-strong)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
    >
      <span className="flex items-start justify-between gap-4">
        <h3 className="text-card-title text-content-primary group-hover:underline group-hover:underline-offset-2">{panel.name}</h3>
        <StatusMark status={panel.status} className="mt-0.5 shrink-0" />
      </span>
      <span className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-caption text-content-muted">
        {panel.rule === 'agree' ? (
          <span className="inline-flex items-center gap-2">Agreement needed <NeededMark needed={panel.agreementNeeded} of={n} /></span>
        ) : (
          <span>Rule <span className="text-content-primary">{RULE_NAME[panel.rule]}</span></span>
        )}
        <span>Hold <span className="font-mono tabular-nums text-content-primary">{panel.holdDays}</span> {panel.holdDays === 1 ? 'day' : 'days'}</span>
        <span>At most <span className="font-mono tabular-nums text-content-primary">{panel.weeklyCap}</span> alerts a week</span>
      </span>
      <ol className="grid gap-1.5 border-t border-[var(--line)] pt-3" aria-label={`${n} models`}>
        {panel.members.map((m, i) => (
          <li key={m.id} className="flex min-w-0 items-center gap-2.5">
            <ModelNumber n={i + 1} size="sm" />
            <span className="min-w-0 text-body-sm text-content-primary">
              {m.name} <span className="text-caption text-content-muted">· {m.how}</span>
            </span>
          </li>
        ))}
      </ol>
      <ul className="mt-auto flex flex-wrap gap-1.5" aria-label={`${panel.assets.length} stocks`}>
        {panel.assets.slice(0, STOCKS_SHOWN).map((a) => (
          <li key={a} className="rounded border border-[var(--line)] px-1.5 py-0.5 font-mono text-xs text-content-secondary">{a}</li>
        ))}
        {more > 0 ? <li className="px-1 py-0.5 font-mono text-xs text-content-muted">+{more}</li> : null}
      </ul>
    </Link>
  )
}

export default async function PanelsPage() {
  const { source } = await labContext()
  const panels = await load(() => source.listPanels())
  if (!panels.ok) return <Problem error={panels.error} />
  // An account with no panel: build one from tested models, or test a thesis first when there are none.
  const library = panels.data.length === 0 ? await load(() => source.libraryModels()) : null
  const noModels = library !== null && library.ok && library.data.length === 0
  const empty = stateCopy(noModels ? 'lab.panels.empty.no-models' : 'panels.empty')
  const scheduled = panels.data.filter((p) => p.status === 'watching').length
  return (
    <div className="space-y-6">
      <LabPath root={{ label: LAB_TITLE, href: labHref.home() }} steps={[{ label: 'Panels' }]} />
      <PageTitle title="Panels" actions={<Link href={labHref.newPanel()} className={buttonClass()}>New panel</Link>} />
      {panels.data.length === 0 ? (
        <PromptPanel
          surface="inline"
          status={empty.status}
          statusLabel={empty.statusLabel}
          title={empty.title}
          description={empty.description}
          actions={<Link href={noModels ? labHref.newThesis() : labHref.newPanel()} className={buttonClass({ size: 'sm' })}>{empty.primary}</Link>}
        />
      ) : (
        <section aria-labelledby="panels-list" className="space-y-3">
          <h2 id="panels-list" className="text-caption text-content-muted">
            <span className="font-mono tabular-nums text-content-primary">{panels.data.length}</span> {panels.data.length === 1 ? 'panel' : 'panels'} · <span className="font-mono tabular-nums text-content-primary">{scheduled}</span> scheduled
          </h2>
          <ul className="grid gap-3 md:grid-cols-2">
            {panels.data.map((p) => (
              <li key={p.id} className="min-w-0">
                <PanelCard panel={p} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
