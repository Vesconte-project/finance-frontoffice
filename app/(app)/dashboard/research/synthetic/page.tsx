import { unstable_rethrow } from 'next/navigation'
import LabFrameFailure from '@/components/model-lab/LabFrameFailure'
import NativeComparison from '@/components/research/NativeComparison'
import { requireSurface, surfaceMetadata } from '@/lib/surface-access'

export const generateMetadata = () => surfaceMetadata('/dashboard/research/synthetic', { title: 'Synthetic variants' })
export const dynamic = 'force-dynamic'

/*
 * The Model Lab's own jobs on example data, outside the Lab's frame, so the page asks for itself.
 * Saved research's `loading.tsx` stays in its own group, `(saved)`: above this page it would send
 * a 200 before the page knows whether it is open.
 */
export default async function SyntheticComparisonPage() {
  try {
    await requireSurface('/dashboard/research/synthetic')
  } catch (error) {
    // Closed or signed out: the site's 404 or its sign-in, decided before anything is sent.
    unstable_rethrow(error)
    return <LabFrameFailure error={error} />
  }
  return <NativeComparison />
}
