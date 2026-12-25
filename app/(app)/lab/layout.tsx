import { unstable_rethrow } from 'next/navigation'
import HeaderPlace from '@/components/header-menu/HeaderPlace'
import LabFrameFailure from '@/components/model-lab/LabFrameFailure'
import PreviewStates from '@/components/model-lab/PreviewStates'
import RemovalNotice from '@/components/model-lab/RemovalNotice'
import { labContext } from '@/lib/model-lab/context'
import { FEATURE_LINKS } from '@/lib/navigation'

export const dynamic = 'force-dynamic'

/**
 * The Lab frame: the container, the preview states and what was just deleted or brought back. There is no Lab bar (FV-29) and no
 * Lab-wide row of places (FV-32, round-3 HomeMap "1.3"): each page opens with the "Model Lab"
 * eyebrow or its breadcrumb (`LabPath`), then its title, and links to other places sit where
 * the boards put them (the home's Runs, Models and New thesis; Feature Lab from the composer;
 * Review on the home for admins). The site header's account menu leads to the Lab home.
 * Each page draws itself in `PageFrame` (components/model-lab/frame). A viewer that cannot be
 * read shows `LabFrameFailure`. The container is the boards' width (Home 1200 px, RunReport 1312 px); its top padding puts the first header text 20–32 px below the site header (the boards: 32–48 px under an 80 px header; 40 px here keeps the heavy Runs page inside its 1800 px).
 */
export default async function LabLayout({ children }: { children: React.ReactNode }) {
  let context
  try {
    context = await labContext()
  } catch (error) {
    // Closed to this reader: the site's 404, or its sign-in once released, decided before anything is sent.
    unstable_rethrow(error)
    return <LabFrameFailure error={error} />
  }
  const { fixtureState } = context
  return (
    <div className="container-lg section-gap pt-4 md:pt-10">
      <HeaderPlace place={FEATURE_LINKS.lab} />
      <RemovalNotice>{children}</RemovalNotice>
      {fixtureState ? <PreviewStates state={fixtureState} /> : null}
    </div>
  )
}
