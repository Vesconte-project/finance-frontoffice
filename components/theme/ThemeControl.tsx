'use client'

import SegmentedControl from '@/components/ui/SegmentedControl'
import segmented from '@/components/ui/SegmentedControl.module.css'
import { cn } from '@/lib/utils'
import { THEME_CHOICES, type ThemeChoice } from '@/lib/theme'
import { useThemeChoice } from './useThemeChoice'
import styles from './ThemeControl.module.css'

const THEME_LABELS: Readonly<Record<ThemeChoice, string>> = { system: 'System', light: 'Light', dark: 'Dark' }

const OPTIONS = { system: { label: THEME_LABELS.system }, light: { label: THEME_LABELS.light }, dark: { label: THEME_LABELS.dark } }

/**
 * System, Light or Dark for the whole site, in this browser. Until the choice is
 * known the same track stands there with nothing marked and nothing to press, so
 * the page never shows a wrong answer and never moves.
 */
export default function ThemeControl({ label = 'Theme', showLabel = true, compact = false, className }: {
  /** The group's name, read aloud and, with `showLabel`, written before it. */
  label?: string
  showLabel?: boolean
  /** The footer's smaller form. */
  compact?: boolean
  className?: string
}) {
  const { choice, setChoice } = useThemeChoice()
  return (
    <span className={cn(styles.root, compact && styles.compact, className)} data-theme-control={choice ? 'ready' : 'pending'}>
      {showLabel ? <span className={styles.label} aria-hidden="true">{label}</span> : null}
      {choice ? (
        <SegmentedControl
          options={THEME_CHOICES}
          optionDetails={OPTIONS}
          value={choice}
          onChange={setChoice}
          ariaLabel={label}
          analyticsId="theme"
        />
      ) : (
        <span className={segmented.control} aria-hidden="true">
          {THEME_CHOICES.map((option) => <span key={option} className={cn(segmented.option, styles.pending)}>{THEME_LABELS[option]}</span>)}
        </span>
      )}
    </span>
  )
}
