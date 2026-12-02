import Link from 'next/link'
import AlertsFeed from '@/components/model-lab/AlertsFeed'
import FirstUse from '@/components/model-lab/FirstUse'
import Problem from '@/components/model-lab/Problem'
import ThesisList from '@/components/model-lab/ThesisList'
import { PageTitle, PastDataNote } from '@/components/model-lab/ui'
import { buttonClass } from '@/components/ui/Button'
import PromptPanel from '@/components/ui/PromptPanel'
import RetryButton from '@/components/ui/RetryButton'
import { labContext, load } from '@/lib/model-lab/context'
import { stateCopy } from '@/lib/state-copy'

export const metadata = { title: 'Model Lab' }
export const dynamic = 'force-dynamic'

export default async function ModelsHomePage() {
  const { source, viewer } = await labContext()
  const [theses, alerts] = await Promise.all([load(() => source.listTheses()), load(() => source.listAlerts())])
  if (!theses.ok) return <Problem error={theses.error} />

  const comparable = theses.data.filter((t) => t.status !== 'draft').length
  const actions = (
    <>
      {comparable >= 2 ? <Link href="/models/compare" className={buttonClass({ variant: 'secondary' })}>Compare</Link> : null}
      <Link href="/models/new" className={buttonClass()}>New test</Link>
    </>
  )

  if (theses.data.length === 0) {
    return (
      <>
        <PageTitle title="Your theses" actions={actions} />
        <FirstUse />
        <PastDataNote />
      </>
    )
  }

  // What changed since the reader last looked. An inbox that is not served (404) has
  // nothing to say and draws nothing; one that failed says so in its own place.
  let aside: React.ReactNode = null
  if (alerts.ok) {
    if (alerts.data.some((a) => !a.read)) aside = <AlertsFeed alerts={alerts.data} unread={viewer.unreadAlerts} />
  } else if (alerts.error.code !== 'not-found') {
    const copy = stateCopy('lab.home.alerts.failed')
    aside = (
      <PromptPanel
        surface={copy.surface}
        status={copy.status}
        statusLabel={copy.statusLabel}
        title={copy.title}
        actions={<RetryButton feedback={false} variant="primary" size="sm" analyticsId="model_lab_home_alerts_retry">{copy.primary}</RetryButton>}
      />
    )
  }

  return (
    <>
      <PageTitle title="Your theses" actions={actions} />
      <ThesisList theses={theses.data} aside={aside} />
      <PastDataNote />
    </>
  )
}
