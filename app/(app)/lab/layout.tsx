import LabFrameFailure from '@/components/model-lab/LabFrameFailure'
import LabNav from '@/components/model-lab/LabNav'
import PreviewStates from '@/components/model-lab/PreviewStates'
import { labContext } from '@/lib/model-lab/context'

export const dynamic = 'force-dynamic'

/**
 * The Lab frame: the container, the tab row when there is a choice of collections
 * (admins: Theses · Review), and the preview states. There is no Lab bar (FV-29):
 * New thesis and the allowance sit in the home's title row, and the detail switch
 * in the header of each block it changes. A viewer that cannot be read shows
 * `LabFrameFailure`.
 */
export default async function LabLayout({ children }: { children: React.ReactNode }) {
  let context
  try {
    context = await labContext()
  } catch (error) {
    return <LabFrameFailure error={error} />
  }
  const { viewer, fixtureState } = context
  return (
    <div className="container-md section-gap">
      <LabNav admin={viewer.role === 'admin'} />
      <div className="space-y-6">{children}</div>
      {fixtureState ? <PreviewStates state={fixtureState} /> : null}
    </div>
  )
}
