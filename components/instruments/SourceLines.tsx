'use client'

import { Suspense, use, type ReactNode } from 'react'
import type { Answer } from '@/lib/instruments/answer'
import { sourcesOf, type IndicatorSources } from '@/lib/instruments/indicator'
import styles from './SourceLines.module.css'

type Answers = readonly Promise<Answer<{ sources: IndicatorSources } | null>>[]

/**
 * The last line of a tab: who published its figures, each source once, whatever the blocks that use it. `children` says
 * what was worked out from them.
 *
 * Usage: `foot={<SourceLines answers={[study, releases]}>Rates worked out from the published index.</SourceLines>}`
 */
export default function SourceLines(props: { answers: Answers; children?: ReactNode }) {
  return <Suspense><Lines {...props} /></Suspense>
}

function Lines({ answers, children }: { answers: Answers; children?: ReactNode }) {
  const sources = sourcesOf(answers.map((answer) => use(answer)).flatMap((answer) => (answer.state === 'ready' && answer.data ? [answer.data.sources] : [])))
  if (!sources.length) return null
  return (
    <p className={styles.source}>
      {sources.map(({ words, figures }) => <span key={words}>{sources.length > 1 ? `${figures.join(', ').replace(/, ([^,]+)$/, ' and $1')} · ` : ''}{words}</span>)}
      {children ? <span>{children}</span> : null}
    </p>
  )
}
