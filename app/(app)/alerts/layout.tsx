import { unstable_rethrow } from 'next/navigation'
import HeaderPlace from '@/components/header-menu/HeaderPlace'
import LabFrameFailure from '@/components/model-lab/LabFrameFailure'
import PreviewStates from '@/components/model-lab/PreviewStates'
import { labContext } from '@/lib/model-lab/context'
import { FEATURE_LINKS } from '@/lib/navigation'

export const dynamic = 'force-dynamic'

/**
 * The site inbox's frame. Alerts are a site place reached from the account menu
 * (IA 2.5), so there is no Lab tab row here: the site header is the only navigation.
 * The alerts are the Model Lab's, so the page reads the same viewer.
 */
export default async function AlertsLayout({ children }: { children: React.ReactNode }) {
  let context
  try {
    context = await labContext()
  } catch (error) {
    // Closed to this reader: the site's 404, or its sign-in once released, decided before anything is sent.
    unstable_rethrow(error)
    return <LabFrameFailure error={error} />
  }
  return (
    <div className="container-md section-gap">
      <HeaderPlace place={FEATURE_LINKS.alerts} />
      <div className="space-y-6">{children}</div>
      {context.fixtureState ? <PreviewStates state={context.fixtureState} /> : null}
    </div>
  )
}
