import type { ReactNode } from 'react'
import { SiteHeader } from '@/components/marketing/site-chrome'
import HeroConstellation from '@/components/marketing/HeroConstellation'
import { ScrollExperience } from '@/components/motion/ScrollRuntime'
import HeroReady from './HeroReady'
import styles from './HomeShell.module.css'

/** The homepage under the site's header and its living field. `hero` fills the first screen, `children` follow it. */
export default function HomeShell({ hero, children, footer }: { hero: ReactNode; children?: ReactNode; footer: ReactNode }) {
  return (
    <ScrollExperience profile="narrative">
      <main className={`marketing-home relative min-h-screen bg-[var(--page-bg)] text-content-primary ${styles.page}`}>
        <HeroReady />
        <SiteHeader activeHref="/" />
        <div className={styles.hero}>{hero}</div>
        <HeroConstellation />
        {/* The attribute the field follows as the reader scrolls. */}
        {children ? <div data-field-story className={styles.sections}>{children}</div> : null}
        {footer}
      </main>
    </ScrollExperience>
  )
}
