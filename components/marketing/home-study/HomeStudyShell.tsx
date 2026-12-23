import { notFound } from 'next/navigation'
import type { ReactNode } from 'react'
import { SiteHeader } from '@/components/marketing/site-chrome'
import HeroConstellation from '@/components/marketing/HeroConstellation'
import { ScrollExperience } from '@/components/motion/ScrollRuntime'
import { stateGalleryEnabled } from '@/lib/qa/state-gallery'
import HeroReady from './HeroReady'
import styles from './HomeStudyShell.module.css'

/** Homepage directions under review, each under the real header and field. `hero` fills the first screen, `children` follow it. */
export default function HomeStudyShell({ hero, children, footer }: { hero: ReactNode; children?: ReactNode; footer: ReactNode }) {
  if (!stateGalleryEnabled()) notFound()
  return (
    <ScrollExperience profile="narrative">
      <main className={`marketing-home relative min-h-screen bg-[var(--page-bg)] text-content-primary ${styles.page}`}>
        <HeroReady />
        <SiteHeader activeHref="/" />
        <div className={styles.hero}>{hero}</div>
        <HeroConstellation />
        {/* The attribute the field already follows today: same camera, same strength, no change to its code. */}
        {children ? <div data-field-story className={styles.sections}>{children}</div> : null}
        {footer}
      </main>
    </ScrollExperience>
  )
}
