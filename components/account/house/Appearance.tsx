'use client'

import ThemeControl from '@/components/theme/ThemeControl'
import { useThemeChoice } from '@/components/theme/useThemeChoice'
import Miniature from './Miniature'
import Room from './Room'
import { PANEL_TITLES } from './panels'
import type { Reached } from './useReach'
import styles from './Appearance.module.css'

/**
 * A company page in light and in dark, as two sheets. The one in force lies on top, whoever chose it.
 * Pressing a sheet is a shortcut for a pointer; the control under them is the one that is read aloud.
 */
export default function Appearance({ reached, className }: Readonly<{ reached: Reached; className?: string }>) {
  const { choice, setChoice } = useThemeChoice()
  return (
    <Room id="appearance" title={PANEL_TITLES.appearance} reached={reached} className={className}>
      <div className={styles.appearance}>
        <div className={styles.sheets} aria-hidden="true">
          <span className={styles.light} onClick={() => setChoice('light')}><Miniature theme="light" /></span>
          <span className={styles.dark} onClick={() => setChoice('dark')}><Miniature theme="dark" /></span>
        </div>
        <div className={styles.choice}>
          <ThemeControl showLabel={false} className={styles.control} />
          <p data-pending={choice === null || undefined}>{choice === 'system' ? <span>Follows your browser. </span> : null}<span>Kept in this browser.</span></p>
        </div>
      </div>
    </Room>
  )
}
