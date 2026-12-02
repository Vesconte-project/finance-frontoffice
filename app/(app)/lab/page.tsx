import Link from 'next/link'
import AlertsFeed from '@/components/model-lab/AlertsFeed'
import Allowance from '@/components/model-lab/Allowance'
import { buttonClass } from '@/components/ui/Button'
import { labHref } from '@/lib/model-lab/ia'
import FirstUse from '@/components/model-lab/FirstUse'
import Problem from '@/components/model-lab/Problem'
import ThesisList from '@/components/model-lab/ThesisList'
import { PastDataNote } from '@/components/model-lab/ui'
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

  // New thesis and the allowance sit in the title row at every width: there is no Lab
  // bar (FV-29). Theses are not compared with each other (plan section 4).
  const title = <HomeTitle allowance={<Allowance viewer={viewer} />} />
  if (theses.data.length === 0) {
    return (
      <>
        {title}
        <FirstUse />
        <PastDataNote />
      </>
    )
  }

  // What changed since the reader last looked, as a link into the site inbox. An inbox
  // that is not served (404) has nothing to say and draws nothing; one that failed says so.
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
      {title}
      <ThesisList theses={theses.data} aside={aside} />
      <PastDataNote />
    </>
  )
}

/**
 * The home's title row: the title, then New thesis, then the allowance. Wide, all
 * three share one row, the allowance beside the button it pays for. Narrow, New
 * thesis stays beside the title and the allowance takes its own line under them, so
 * nothing runs past the edge at 320 px.
 */
function HomeTitle({ allowance }: { allowance: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-3" data-lab-home-title="">
      <h1 className="mr-auto text-page-title text-content-primary">Your theses</h1>
      <div className="order-last basis-full sm:order-none sm:basis-auto">{allowance}</div>
      <Link href={labHref.newThesis()} className={buttonClass({ size: 'sm' })}>New thesis</Link>
    </div>
  )
}
