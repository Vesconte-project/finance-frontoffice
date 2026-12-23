import Link from 'next/link'
import Problem from './Problem'
import { buttonClass } from '@/components/ui/Button'
import PromptPanel from '@/components/ui/PromptPanel'
import { ModelLabError } from '@/lib/model-lab/contract'
import { toModelLabError } from '@/lib/model-lab/backend-source'
import { stateCopy } from '@/lib/state-copy'
import { SurfaceUnavailable } from '@/lib/surface-access'

/**
 * What a page that reads the Model Lab shows when the viewer cannot be read: that the Lab
 * did not respond when the account's access could not be read, the "Being built" page when
 * the Lab is not served at all, any other failure's page otherwise. Shared by the Lab frame
 * and the site inbox at `/alerts`.
 */
export default function LabFrameFailure({ error }: { error: unknown }) {
  if (error instanceof SurfaceUnavailable) {
    return (
      <div className="container-md section-gap">
        <Problem error={new ModelLabError('unavailable', error.retryAfter)} />
      </div>
    )
  }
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
