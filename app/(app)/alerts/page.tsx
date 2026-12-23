import Link from 'next/link'
import AlertsInbox from '@/components/model-lab/AlertsInbox'
import ReloadButton from '@/components/model-lab/alerts/ReloadButton'
import { buttonClass } from '@/components/ui/Button'
import PromptPanel from '@/components/ui/PromptPanel'
import { labContext, load } from '@/lib/model-lab/context'
import { currentTimeMs } from '@/lib/model-lab/time'
import { stateCopy } from '@/lib/state-copy'
import { labHref } from '@/lib/model-lab/ia'
import { surfaceMetadata } from '@/lib/surface-access'

export async function generateMetadata() {
  return surfaceMetadata('/alerts', { title: 'Alerts' })
}
export const dynamic = 'force-dynamic'

/** `?source=thesis:{id}` or `panel:{id}` opens on one source; `?show=unread` on what is unread. */
export default async function AlertsPage({ searchParams }: { searchParams: Promise<{ source?: string; show?: string }> }) {
  const query = await searchParams
  const initialSource = typeof query.source === 'string' && /^(thesis|panel):[0-9a-f-]{36}$/i.test(query.source) ? query.source : null
  const initialFilter = query.show === 'unread' ? 'unread' : 'all'
  const { source, viewer } = await labContext()
  // The theses and panels add their current state beside the alerts; the inbox stands without them.
  const [alerts, theses, panels] = await Promise.all([load(() => source.listAlerts()), load(() => source.listTheses()), load(() => source.listPanels())])

  if (!alerts.ok) {
    // An inbox that is not served yet is not a failure: the page keeps its frame, the
    // timeline holds the state and the theses and panels being watched show beside it.
    if (alerts.error.code === 'not-found') {
      return (
        <AlertsInbox
          alerts={[]}
          notOpen
          todayDay={new Date(currentTimeMs()).toISOString().slice(0, 10)}
          theses={theses.ok ? theses.data : null}
          panels={panels.ok ? panels.data : null}
          unreadTotal={null}
        />
      )
    }
    const copy = stateCopy('alerts.failed')
    return (
      <PromptPanel
        surface="page"
        section={copy.section}
        status={copy.status}
        statusLabel={copy.statusLabel}
        title={copy.title}
        actions={<ReloadButton>{copy.primary}</ReloadButton>}
      />
    )
  }

  // Nothing to watch yet: no thesis and no panel. A list that failed to load is not "nothing".
  const nothingWatched = theses.ok && theses.data.length === 0 && (!panels.ok || panels.data.length === 0)
  if (alerts.data.length === 0 && nothingWatched) {
    const copy = stateCopy('alerts.new')
    return (
      <PromptPanel
        surface="page"
        section={copy.section}
        status={copy.status}
        statusLabel={copy.statusLabel}
        title={copy.title}
        description={copy.description}
        actions={<Link href={labHref.newThesis()} className={buttonClass()}>{copy.primary}</Link>}
      />
    )
  }

  return (
    <AlertsInbox
      alerts={alerts.data}
      todayDay={new Date(currentTimeMs()).toISOString().slice(0, 10)}
      theses={theses.ok ? theses.data : null}
      panels={panels.ok ? panels.data : null}
      unreadTotal={Number.isFinite(viewer.unreadAlerts) ? viewer.unreadAlerts : null}
      initialFilter={initialFilter}
      initialSource={initialSource}
    />
  )
}
