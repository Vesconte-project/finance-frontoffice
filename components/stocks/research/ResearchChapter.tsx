import type { CSSProperties, ReactNode } from 'react'
import MissingValue from '@/components/ui/MissingValue'
import { formatFullDay } from '@/lib/format-date'
import { MISSING_REASON } from '@/lib/missing-value'
import styles from './ResearchChapter.module.css'

/**
 * One chapter of a ticker research view: a short label, the chart that tells the
 * story, and the detail beside it.
 *
 * The chapter responds to the space it is given, not to the device: the detail
 * column sits beside the chart (and stays in view while the chart scrolls) when
 * the chapter is wide enough, becomes a grid of cards under the chart at medium
 * widths, and stacks under it when narrow. `band` alternates the background so
 * consecutive chapters separate without rules.
 */
export default function ResearchChapter({
  id,
  label,
  heading = label,
  lead,
  aside,
  dock,
  drawing,
  band = false,
  actions,
  measure,
  children,
}: {
  /** Anchor for the chapter; also names its heading. */
  id: string
  /** Short subject label, never a question. */
  label: string
  /** What the heading says in its place, where an answer that comes after the page can still change it. */
  heading?: ReactNode
  /** The chapter's one large number, usually a `LeadStat`. */
  lead?: ReactNode
  /** Detail shown beside the chart: cards with the "why". */
  aside?: ReactNode
  /**
   * What a press in the chapter opens, as tall as `--chapter-dock`. It rests at the chapter's end
   * and, until the reader gets there, keeps to the foot of the window: nothing above it moves.
   */
  dock?: ReactNode
  /** `wide`: the drawing keeps the whole width until there is room for it and for the detail beside it. */
  drawing?: 'wide'
  band?: boolean
  /** Chapter-level controls, such as a period or unit selector. */
  actions?: ReactNode
  /**
   * The colour of what the chapter measures (a CSS colour, usually a theme
   * role). It marks the heading and is exposed to the chapter's charts as
   * `--chapter-measure`, so a measure keeps one colour across the page.
   */
  measure?: string
  children: ReactNode
}) {
  const headingId = `${id}-label`
  return (
    <section
      id={id}
      className={styles.chapter}
      data-research-chapter={id}
      data-band={band ? 'true' : undefined}
      data-measure={measure ? 'true' : undefined}
      style={measure ? ({ '--chapter-measure': measure } as CSSProperties) : undefined}
      aria-labelledby={headingId}
    >
      <div className={styles.frame}>
        <header className={styles.head}>
          <h2 id={headingId} className={styles.label}>{heading}</h2>
          {actions ? <div className={styles.actions} data-chapter-actions>{actions}</div> : null}
        </header>
        <div className={styles.grid} data-has-aside={aside ? 'true' : undefined} data-has-dock={dock ? 'true' : undefined} data-drawing={drawing}>
          <div className={styles.main} data-chapter-main>
            {lead}
            {children}
          </div>
          {aside ? <aside className={styles.aside} data-chapter-aside aria-label={`${label}: detail`}>{aside}</aside> : null}
          {dock ? <div className={styles.dock} data-chapter-dock>{dock}</div> : null}
        </div>
      </div>
    </section>
  )
}

/**
 * The chapter's large number. `label` names it above the value at reading size,
 * so the number's meaning is read with it; `context` finishes the sentence,
 * on one line where the chapter is wide enough with `inLine`.
 */
export function LeadStat({
  value,
  context,
  tone,
  label,
  inLine = false,
}: {
  value: ReactNode
  context?: ReactNode
  tone?: 'up' | 'down'
  label?: string
  inLine?: boolean
}) {
  return (
    <div className={styles.lead} data-lead-stat data-in-line={inLine || undefined}>
      {label ? <p className={styles.leadLabel}>{label}</p> : null}
      <p className={styles.leadLine}>
        <span className={styles.leadValue} data-tone={tone}>{value}</span>
        {context ? <span className={styles.leadContext}>{context}</span> : null}
      </p>
    </div>
  )
}

/**
 * A headline figure the source publishes empty for now: its place keeps the label, the
 * dashed missing mark and, when the backend says why, the reason in a few words. Never
 * "Being built", which is for a block that does not exist yet.
 */
export function MissingLead({ label, subject, reason }: { label: string; subject: string; reason: string | null }) {
  return (
    <div data-summary-unavailable="">
      <LeadStat
        label={label}
        value={<MissingValue variant="label" subject={subject} reason={MISSING_REASON.notAvailableNow} />}
        context={reason ?? undefined}
      />
    </div>
  )
}

/**
 * The quiet line at the foot of a chapter: when its figures were measured and
 * how its chart is drawn. It is there to answer a doubt, not to be read first.
 */
export function ChapterNote({ children }: { children: ReactNode }) {
  return <p className={styles.note} data-chapter-note>{children}</p>
}

/** Where a paused or not-tracked listing's figures stop: "Last reported Sep 30, 2025" (FV-22). */
export function LastReported({ date }: { date: string | null }) {
  const day = formatFullDay(date)
  return day ? <p className={styles.note} data-chapter-note data-last-reported>Last reported {day}</p> : null
}

/** A detail card for the chapter's side column. `heading` is `h2` for a card that stands outside a chapter. */
export function ChapterCard({ title, meta, heading: Heading = 'h3', children }: { title?: string; meta?: ReactNode; heading?: 'h2' | 'h3'; children: ReactNode }) {
  return (
    <div className={styles.card} data-chapter-card>
      {title || meta ? (
        <div className={styles.cardHead}>
          {title ? <Heading className={styles.cardTitle}>{title}</Heading> : null}
          {meta ? <span className={styles.cardMeta}>{meta}</span> : null}
        </div>
      ) : null}
      {children}
    </div>
  )
}
