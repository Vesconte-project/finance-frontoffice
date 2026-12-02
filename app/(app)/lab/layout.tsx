import Link from 'next/link'
import Allowance from '@/components/model-lab/Allowance'
import DepthSwitch from '@/components/model-lab/DepthSwitch'
import LabFrameFailure from '@/components/model-lab/LabFrameFailure'
import LabNav from '@/components/model-lab/LabNav'
import PreviewStates from '@/components/model-lab/PreviewStates'
import { buttonClass } from '@/components/ui/Button'
import { labContext } from '@/lib/model-lab/context'
import { labHref } from '@/lib/model-lab/ia'

export const dynamic = 'force-dynamic'

/**
 * The Lab frame: the Lab's one tab row (its collections), how much detail the pages
 * show (the depth), what is left of the allowance, and the one action that starts
 * something new. A viewer that cannot be read shows `LabFrameFailure`.
 */
export default async function LabLayout({ children }: { children: React.ReactNode }) {
  let context
  try {
    context = await labContext()
  } catch (error) {
    return <LabFrameFailure error={error} />
  }
  const { viewer, depth, fixtureState } = context
  return (
    <div className="container-md section-gap">
      {/* One row at every width (critic F1, 2026-12-02): on a phone the depth is a select
          and the allowance and New thesis move into the home's header. */}
      <div className="flex items-center justify-between gap-x-4 border-b border-[var(--line)] sm:flex-wrap sm:gap-x-6">
        <LabNav admin={viewer.role === 'admin'} />
        <div className="flex shrink-0 items-center gap-x-5 gap-y-2 py-1.5 sm:flex-wrap sm:py-2">
          <DepthSwitch depth={depth} lab={viewer.role === 'admin'} />
          <div className="hidden items-center gap-x-5 sm:flex">
            <Allowance viewer={viewer} />
            <Link href={labHref.newThesis()} className={buttonClass({ size: 'sm' })}>New thesis</Link>
          </div>
        </div>
      </div>
      <div className="mt-6 space-y-6">{children}</div>
      {fixtureState ? <PreviewStates state={fixtureState} /> : null}
    </div>
  )
}
