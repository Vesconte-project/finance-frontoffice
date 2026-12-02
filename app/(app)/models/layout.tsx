import Link from 'next/link'
import Allowance from '@/components/model-lab/Allowance'
import DepthSwitch from '@/components/model-lab/DepthSwitch'
import LabNav from '@/components/model-lab/LabNav'
import PreviewStates from '@/components/model-lab/PreviewStates'
import Problem from '@/components/model-lab/Problem'
import { buttonClass } from '@/components/ui/Button'
import PromptPanel from '@/components/ui/PromptPanel'
import { labContext } from '@/lib/model-lab/context'
import { ModelLabError } from '@/lib/model-lab/contract'
import { toModelLabError } from '@/lib/model-lab/backend-source'
import { stateCopy } from '@/lib/state-copy'

export const dynamic = 'force-dynamic'

/**
 * The Lab frame: where the reader is in the Model Lab (the navigation), how much
 * detail the pages show (the depth), and what is left of the allowance. When the
 * Model Lab is not served at all, the frame is the "Being built" page; any other
 * failure to read the viewer is that error's page.
 */
export default async function ModelsLayout({ children }: { children: React.ReactNode }) {
  let context
  try {
    context = await labContext()
  } catch (error) {
    const failure = error instanceof ModelLabError ? error : toModelLabError(error)
    if (failure.code === 'unavailable') {
      const copy = stateCopy('lab.unpublished')
      return (
        <div className="container-md section-gap">
          <PromptPanel
            surface={copy.surface}
            status={copy.status}
            statusLabel={copy.statusLabel}
            section={copy.section}
            title={copy.title}
            actions={<Link href="/dashboard/watchlist" className={buttonClass()}>{copy.primary}</Link>}
          />
        </div>
      )
    }
    return (
      <div className="container-md section-gap">
        <Problem error={failure} />
      </div>
    )
  }
  const { viewer, depth, fixtureState } = context
  return (
    <div className="container-md section-gap">
      <div className="flex flex-wrap items-center justify-between gap-x-6 border-b border-[var(--line)]">
        <LabNav unread={viewer.unreadAlerts} admin={viewer.role === 'admin'} />
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 py-2">
          <DepthSwitch depth={depth} lab={viewer.role === 'admin'} />
          <Allowance viewer={viewer} />
        </div>
      </div>
      <div className="mt-6 space-y-6">{children}</div>
      {fixtureState ? <PreviewStates state={fixtureState} /> : null}
    </div>
  )
}
