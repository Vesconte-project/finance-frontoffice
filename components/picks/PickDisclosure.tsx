import Link from 'next/link'
import type { ResearchDisclosure } from '@/lib/legal/research'
import type { PickFilters } from '@/lib/picks'
import { PICK_DISCLOSURE, PICK_READING_CONTENT, PICK_SCORE_CAVEAT, type PickReadingKey } from '@/lib/picks-content'
import { rankingCoverage } from '@/lib/reading-eligibility'
import styles from './Rankings.module.css'

const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1)

/**
 * Who made this ranking, what it rests on, when, and what it is not.
 *
 * Rendered wherever a ranking is, signed in or out, because the obligation attaches
 * to publishing the ranking rather than to who is reading it. The essentials are one
 * line; the full statement opens in place and is in the document either way. On a ranking's
 * own page it also holds the method: what is weighed, what is ignored and who is left out.
 */
export default function PickDisclosure({
  asOfLabel,
  reading,
  filters,
  research,
}: {
  asOfLabel: string | null
  /** The ranking this page is about; a page that describes its method elsewhere leaves it out. */
  reading?: PickReadingKey
  filters?: PickFilters
  /** From `researchDisclosure()`, read on the server. */
  research: ResearchDisclosure
}) {
  const content = reading ? PICK_READING_CONTENT[reading] : null
  const rows = [
    { term: 'Who', detail: research.author ? `${research.author}, is responsible for this ranking. ${PICK_DISCLOSURE.producer}` : PICK_DISCLOSURE.producer },
    { term: 'What it is', detail: PICK_DISCLOSURE.general },
    {
      term: 'Basis',
      detail: asOfLabel ? `${PICK_DISCLOSURE.basis} Data as of ${asOfLabel}.` : PICK_DISCLOSURE.basis,
    },
    ...(content ? [
      {
        term: 'What it weighs',
        detail: `${content.measures.map(({ label, weight, detail }) => `${label}${weight ? ` ${weight}` : ''} (${lower(detail)})`).join('; ')}. It ignores ${content.ignores.toLowerCase()}.`,
      },
      { term: 'Score', detail: PICK_SCORE_CAVEAT },
      {
        term: 'Left out',
        detail: [rankingCoverage(filters), 'Funds and ETFs are not ranked as companies.', content.note].filter(Boolean).join(' '),
      },
    ] : []),
    { term: 'Conflicts of interest', detail: PICK_DISCLOSURE.conflicts },
    { term: 'Risk', detail: PICK_DISCLOSURE.risk },
  ]

  return (
    <section className={styles.disclosure} aria-label="About this ranking" data-pick-disclosure="">
      <p className={styles.disclosureLine}>
        <strong>General ranking, not personal advice.</strong> Prepared automatically by Vesconte
        {asOfLabel ? ` from data as of ${asOfLabel}` : ''}.{research.author ? ` Responsible: ${research.author}.` : ''} We own shares in at least one company ranked on this site. Shares can lose value.
      </p>
      <details className={styles.fold}>
        <summary>Full disclosure</summary>
        <div className={styles.foldBody}>
          <dl className={styles.disclosureList}>
            {rows.map((row) => (
              <div key={row.term}>
                <dt>{row.term}</dt>
                <dd>{row.detail}</dd>
              </div>
            ))}
          </dl>
          <p>
            <Link href="/product#methodology" className={styles.inlineLink}>
              Read the full methodology
            </Link>
            {research.href ? (
              <>
                {' '}or the{' '}
                <Link href={research.href} className={styles.inlineLink}>research disclosures</Link>
              </>
            ) : null}
          </p>
        </div>
      </details>
    </section>
  )
}
