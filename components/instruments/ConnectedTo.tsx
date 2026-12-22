import Link from 'next/link'
import { ChapterCard } from '@/components/stocks/research/ResearchChapter'
import MiniLine from '@/components/instruments/MiniLine'
import { INSTRUMENT_GROUPS, INSTRUMENT_KINDS } from '@/lib/instruments/kinds'
import type { Connection } from '@/lib/instruments/view'
import styles from './ConnectedTo.module.css'

/**
 * What an instrument is tied to, grouped by kind in the search's order. Each row says why it
 * is here (its basis), and one without a basis is not drawn. Goes in `InstrumentPage`'s
 * `rail`: beside the main chart on a wide screen, at the end of the page on a phone.
 *
 * Usage: `<ConnectedTo connections={connections} miniPeriod="12 months" />`
 */
export default function ConnectedTo({
  connections,
  miniPeriod,
}: {
  connections: readonly Connection[]
  /** What the small lines cover, named once in the head: "12 months". */
  miniPeriod?: string
}) {
  const shown = connections.filter((connection) => connection.basis.trim() !== '')
  if (shown.length === 0) return null
  const groups = INSTRUMENT_GROUPS.flatMap((group) => {
    const rows = shown.filter((connection) => INSTRUMENT_KINDS[connection.kind].group === group)
    return rows.length ? [{ group, rows }] : []
  })
  const lines = shown.some((connection) => connection.mini)
  return (
    <nav className={styles.root} aria-label="Connected to" data-connected-to="">
      <ChapterCard title="Connected to" meta={lines ? miniPeriod : undefined}>
        <div className={styles.groups}>
          {groups.map(({ group, rows }) => (
            <section key={group} aria-label={group}>
              <h4 className={styles.group}>{group}</h4>
              <ul className={styles.rows}>
                {rows.map((row) => (
                  <li key={row.key}>
                    <Link prefetch={false} href={row.href} className={styles.row}>
                      <span className={styles.words}>
                        <span className={styles.name}>{row.name}</span>
                        <span className={styles.basis}>{row.basis}</span>
                      </span>
                      {row.mini ? <MiniLine values={row.mini} className={styles.mini} /> : null}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </ChapterCard>
    </nav>
  )
}
