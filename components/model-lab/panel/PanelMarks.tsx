import { CalendarClock, Pause } from 'lucide-react'
import type { ModelSkill, PanelSummary } from '@/lib/model-lab/contract'
import { CONDITION_LABELS, SKILL_SCALE, SKILL_THRESHOLD, skillPosition } from '@/lib/model-lab/conditions'
import { cn } from '@/lib/utils'
import styles from './panel.module.css'

/*
 * The marks the panels screens are read through. Each one carries its meaning in
 * shape and in words for assistive technology. None uses the gain or loss colours
 * except a signed return or move, which always shows its sign: a flag, a skill or
 * an agreement is not a call to buy or sell.
 */

export const CONDITION_KEYS: readonly string[] = Object.keys(CONDITION_LABELS)

/** A model's number on this panel, so a narrow grid can name it in one character. */
export function ModelNumber({ n, solid = false, size = 'md', className }: { n: number; solid?: boolean; size?: 'sm' | 'md'; className?: string }) {
  return (
    <span aria-hidden="true" className={cn(styles.num, className)} data-solid={solid ? '' : undefined} data-size={size}>
      {n}
    </span>
  )
}

/** Scheduled (re-tested on its schedule) or paused, as a shape and its word. */
export function StatusMark({ status, className }: { status: PanelSummary['status']; className?: string }) {
  const Icon = status === 'watching' ? CalendarClock : Pause
  return (
    // Joined by hand: tailwind-merge reads the size and the colour roles as one group and would drop the size.
    <span className={`inline-flex items-center gap-1.5 text-caption font-medium ${status === 'watching' ? 'text-content-primary' : 'text-content-muted'}${className ? ` ${className}` : ''}`}>
      <Icon aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={1.75} />
      {status === 'watching' ? 'Scheduled' : 'Paused'}
    </span>
  )
}

/** One model on one stock today: a solid ink dot flags it, a ring does not; grey when the model is not suited to today. */
export function FlagDot({ flagged, suited, label }: { flagged: boolean; suited: boolean; label?: string }) {
  return (
    <span
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={styles.flag}
      data-flagged={flagged ? '' : undefined}
      data-unsuited={suited ? undefined : ''}
    >
      <i />
    </span>
  )
}

/** The flag dots' key, in one line. */
export function FlagLegend({ showUnsuited }: { showUnsuited: boolean }) {
  return (
    <p className={styles.legend} data-flag-legend="">
      <span><FlagDot flagged suited /> Flags it</span>
      <span><FlagDot flagged={false} suited /> Does not</span>
      {showUnsuited ? <span><FlagDot flagged suited={false} /> Flags it, not suited to today</span> : null}
    </p>
  )
}

const pct = (v: number) => `${Math.round(v * 100)}%`

/** One hit rate on the skill window, with the 55% reference tick and its number. */
export function SkillTrack({ value, condition }: { value: number | undefined; condition: string }) {
  const known = typeof value === 'number' && Number.isFinite(value)
  const below = known && value < SKILL_THRESHOLD
  return (
    <span className={styles.skill} role="img" aria-label={`${CONDITION_LABELS[condition] ?? condition}: ${known ? pct(value) : 'Not known'}`}>
      <span aria-hidden="true" className={styles.track} data-below={below ? '' : undefined} style={{ ['--ref' as never]: skillPosition(SKILL_THRESHOLD) }}>
        <b />
        {known ? <i style={{ ['--at' as never]: skillPosition(value) }} /> : null}
      </span>
      <span aria-hidden="true" className={styles.skillValue} data-below={below ? '' : undefined}>{known ? Math.round(value * 100) : ''}</span>
    </span>
  )
}

/** A model's hit rate in each of the five conditions, in the order the head names them. */
export function SkillRow({ skill, className }: { skill: ModelSkill; className?: string }) {
  return (
    <span className={cn(styles.skillRow, className)}>
      {CONDITION_KEYS.map((key) => <SkillTrack key={key} value={skill[key]} condition={key} />)}
    </span>
  )
}

/** The condition names over a column of skill rows. */
export function SkillHead({ className }: { className?: string }) {
  return (
    <span aria-hidden="true" className={cn(styles.skillHeadBox, className)}>
      <span className={styles.skillHead}>
        {CONDITION_KEYS.map((key) => <span key={key}>{CONDITION_LABELS[key]}</span>)}
      </span>
    </span>
  )
}

/** The skill window's key: "Hit rate on days like this, 40–70%, tick at 55%". */
export function SkillScaleKey() {
  const ref = Math.round(SKILL_THRESHOLD * 100)
  return (
    <>
      <span className={cn(styles.scaleKey, styles.keyFull)}>
        <span>{Math.round(SKILL_SCALE.min * 100)}%</span>
        <span aria-hidden="true" className={styles.track} style={{ ['--ref' as never]: skillPosition(SKILL_THRESHOLD) }}><b /></span>
        <span>{Math.round(SKILL_SCALE.max * 100)}%</span>
        <span className="font-sans">· tick at {ref}%</span>
      </span>
      <span className={cn(styles.scaleKey, styles.keyCompact)}>
        <span aria-hidden="true" className={styles.keyDot} /> <span className="font-sans">{ref}% or more</span>
        <span aria-hidden="true" className={styles.keyDot} data-below="" /> <span className="font-sans">below</span>
      </span>
    </>
  )
}

/** A share from 0 to 1 as an ink bar from zero, with its percent. */
export function Meter({ value, label, thin = false, phoneValueOnly = false, className }: { value: number; label: string; thin?: boolean; phoneValueOnly?: boolean; className?: string }) {
  const share = Math.max(0, Math.min(1, value))
  return (
    <span className={cn(styles.bar, className)} role="img" aria-label={`${label}: ${pct(share)}`} data-phone={phoneValueOnly ? 'value' : undefined}>
      <span aria-hidden="true" className={styles.barTrack} data-kind="meter" data-size={thin ? 'thin' : undefined}>
        <i style={{ width: `${share * 100}%` }} />
      </span>
      <span aria-hidden="true" className={styles.barValue}>{pct(share)}</span>
    </span>
  )
}

/**
 * A signed value as a bar from a zero line in the middle. `sign` colours the mark
 * up or down (returns, moves); `ink` keeps it neutral (a fall, a correlation).
 */
export function SignedBar({ value, max, text, label, tone = 'sign', className }: { value: number; max: number; text: string; label: string; tone?: 'sign' | 'ink'; className?: string }) {
  const reach = max > 0 ? Math.min(1, Math.abs(value) / max) : 0
  const half = reach * 50
  return (
    <span className={cn(styles.bar, className)} role="img" aria-label={`${label}: ${text}`}>
      <span aria-hidden="true" className={styles.barTrack} data-kind="signed" data-ink={tone === 'ink' ? '' : undefined}>
        {reach > 0 ? <i data-sign={value > 0 ? 'up' : 'down'} style={value > 0 ? { left: '50%', width: `${half}%` } : { right: '50%', width: `${half}%` }} /> : null}
      </span>
      <span aria-hidden="true" className={styles.barValue}>{text}</span>
    </span>
  )
}

/** A count or size as an ink bar from zero against the largest in its column. */
export function SizeBar({ value, max, text, label, className }: { value: number; max: number; text: string; label: string; className?: string }) {
  const share = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0
  return (
    <span className={cn(styles.bar, className)} role="img" aria-label={`${label}: ${text}`}>
      <span aria-hidden="true" className={styles.barTrack} data-kind="meter">
        <i style={{ width: `${share * 100}%` }} />
      </span>
      <span aria-hidden="true" className={styles.barValue}>{text}</span>
    </span>
  )
}
