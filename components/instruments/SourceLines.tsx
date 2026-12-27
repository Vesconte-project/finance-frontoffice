'use client'

import { Fragment, Suspense, use, type ReactNode } from 'react'
import type { Answer } from '@/lib/instruments/answer'
import { listed } from '@/lib/instruments/format'
import { sourcesOf, type IndicatorSources } from '@/lib/instruments/indicator'
import styles from './SourceLines.module.css'

type Said = { sources: IndicatorSources; /** Pages of a source, beside its line. */ links?: readonly { label: string; href: string }[] }
type Answers = readonly Promise<Answer<Said | null>>[]

/** After who published them, the figures that are not as published: all of them, or which. */
const oursOf = ({ figures, ours }: IndicatorSources[number]) => (!ours.length ? null : ` · our calculation${ours.length < figures.length ? `: ${listed(ours)}` : ''}`)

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
  const sources = sourcesOf(came.map((one) => one.sources)).flatMap(({ words, figures, ours }) => (figures.length && !here(figures).length ? [] : [{ words, figures: here(figures), ours: here(ours) }]))
  if (!sources.length) return null
  return (
    <p className={styles.source}>
      {sources.map((source) => <span key={source.words}>{sources.length > 1 ? `${listed(source.figures)} · ` : ''}{source.ours.length ? source.words.replace(/\.$/, '') : source.words}{oursOf(source)}</span>)}
      {links.length ? <span>{links.map(({ label, href }, index) => <Fragment key={href}>{index ? ' · ' : null}<a href={href} target="_blank" rel="noreferrer">{label}</a></Fragment>)}</span> : null}
      {children ? <span>{children}</span> : null}
    </p>
  )
}
