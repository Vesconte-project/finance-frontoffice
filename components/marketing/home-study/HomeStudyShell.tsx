import { notFound } from 'next/navigation'
import type { ReactNode } from 'react'
import { SiteHeader } from '@/components/marketing/site-chrome'
import HeroConstellation from '@/components/marketing/HeroConstellation'
import DockingSearch from '@/components/marketing/DockingSearch'
import { ScrollExperience } from '@/components/motion/ScrollRuntime'
import { stateGalleryEnabled } from '@/lib/qa/state-gallery'
import HomeFooter from './HomeFooter'
import styles from './HomeStudyShell.module.css'

/** Homepage directions under review, each under the real header, hero and field. Only what lies over the field changes. */
export default function HomeStudyShell({ children }: { children: ReactNode }) {
  if (!stateGalleryEnabled()) notFound()
  return (
    <ScrollExperience profile="narrative">
      <main className="marketing-home relative min-h-screen bg-[var(--page-bg)] text-content-primary">
        <SiteHeader activeHref="/" />
        <DockingSearch />
        <HeroConstellation />
        {/* The attribute the field already follows today: same camera, same strength, no change to its code. */}
        <div data-field-story className={styles.sections}>{children}</div>
        <HomeFooter />
      </main>
    </ScrollExperience>
  )
}
