import { unstable_rethrow } from 'next/navigation'
import Companies from '@/components/companies/Companies'
import HeaderPlace from '@/components/header-menu/HeaderPlace'
import { FEATURE_LINKS } from '@/lib/navigation'
import { requireSurface, surfaceMetadata, SurfaceUnavailable } from '@/lib/surface-access'

export const generateMetadata = () => surfaceMetadata('/companies', {
  title: 'Build your ranking',
  description: 'Choose your figures and set your weights. The order is yours.',
  robots: { index: false, follow: true },
})
export const dynamic = 'force-dynamic'

/** The ranking the reader builds. Closed, it is the site's 404 (lib/surfaces.ts); released, it needs no account. */
export default async function CompaniesPage() {
  try {
    await requireSurface('/companies')
  } catch (error) {
    // Closed or signed out: decided before anything is sent. An access that cannot be read is not
    // a closed page: the figures' own route answers for it, with the page's failed state.
    unstable_rethrow(error)
    if (!(error instanceof SurfaceUnavailable)) throw error
  }
  return (
    <>
      <HeaderPlace place={FEATURE_LINKS.companies} />
      <Companies />
    </>
  )
}
