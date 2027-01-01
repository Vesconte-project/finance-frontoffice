'use client'

import { Fragment, Suspense, use, type ReactNode } from 'react'
import type { Answer } from '@/lib/instruments/answer'
import { listed } from '@/lib/instruments/format'
import { creditOf, sourcesOf, type IndicatorSources } from '@/lib/instruments/indicator'
import styles from './SourceLines.module.css'

type Said = { sources: IndicatorSources; /** Pages of a source, beside its line. */ links?: readonly { label: string; href: string }[] }
type Answers = readonly Promise<Answer<Said | null>>[]

/** After who published them, the figures that are not as published: all of them, or which. */
const oursOf = ({ figures, ours, ofDays }: IndicatorSources[number]) => (!ours.length ? null : ` · our calculation${ofDays ? ' from the daily prices' : ''}${ours.length < figures.length ? `: ${listed(ours)}` : ''}`)

/** Who published some figures and which of them are worked out, a source to a line. For the foot of one block; a whole tab has `SourceLines`. */
export const SourceWords = ({ sources }: { sources: IndicatorSources }) => sources.map((source) => <span key={source.words} className={styles.each}>{sources.length > 1 && source.figures.length ? `${listed(source.figures)} · ` : ''}{source.ours.length ? creditOf(source).replace(/\.$/, '') : creditOf(source)}{oursOf(source)}</span>)

/**
 * The last line of a tab: who published its figures, each source once, whatever the blocks that use it, and which of them
 * the backend worked out. `children` says what the page itself subtracts.
 *
 * Usage: `foot={<SourceLines answers={[answer, now]}>Changes are worked out from the published yields.</SourceLines>}`
 */
export default function SourceLines(props: { answers: Answers; /** Figures an answer has for another tab, by the site's names: not said on this one, nor who published nothing else. */ elsewhere?: readonly string[]; children?: ReactNode }) {
  return <Suspense><Lines {...props} /></Suspense>
}

function Lines({ answers, elsewhere = [], children }: { answers: Answers; elsewhere?: readonly string[]; children?: ReactNode }) {
  const here = (names: readonly string[]) => names.filter((name) => !elsewhere.includes(name))
  const came = answers.map((answer) => use(answer)).flatMap((answer) => (answer.state === 'ready' && answer.data ? [answer.data] : [])), links = came.flatMap((one) => one.links ?? [])
  const sources = sourcesOf(came.map((one) => one.sources)).flatMap((source) => (source.figures.length && !here(source.figures).length ? [] : [{ ...source, figures: here(source.figures), ours: here(source.ours) }]))
  if (!sources.length) return null
  return (
    <p className={styles.source}>
      <SourceWords sources={sources} />
      {links.length ? <span>{links.map(({ label, href }, index) => <Fragment key={href}>{index ? ' · ' : null}<a href={href} target="_blank" rel="noreferrer">{label}</a></Fragment>)}</span> : null}
      {children ? <span>{children}</span> : null}
    </p>
  )
}
