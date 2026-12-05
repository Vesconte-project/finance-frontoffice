import LabFrameFailure from '@/components/model-lab/LabFrameFailure'
import LabNav from '@/components/model-lab/LabNav'
import PreviewStates from '@/components/model-lab/PreviewStates'
import { labContext } from '@/lib/model-lab/context'

export const dynamic = 'force-dynamic'

/**
 * The Lab frame: the container, the Lab's places in one quiet line (Lab home · Runs ·
 * New thesis · Feature Lab · Models; Review for admins; `LabNav`), and the preview states.
 * There is no Lab bar (FV-29): the allowance sits in the home's title row, and a control
 * sits in the header of the block it changes. Each page draws itself in `PageFrame`
 * (components/model-lab/frame). A viewer that cannot be read shows `LabFrameFailure`.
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
