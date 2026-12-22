import Link from 'next/link'
import { ChapterCard } from '@/components/stocks/research/ResearchChapter'
import MiniLine from '@/components/instruments/MiniLine'
import { INSTRUMENT_GROUPS, INSTRUMENT_KINDS } from '@/lib/instruments/kinds'
import { changeTone, formatInstrumentChange } from '@/lib/instruments/format'
import type { Connection } from '@/lib/instruments/view'
import styles from './ConnectedTo.module.css'

/**
 * What an instrument is tied to, grouped by kind in the search's order. Each row says why it
 * is here (its basis), and one without a basis is not drawn. Goes in `InstrumentPage`'s
 * `rail`: beside the main chart on a wide screen, at the end of the page on a phone.
 *
 * A row's small line fills its own height, so its `change` is printed beside it: give both
 * from one series, over the period named in `miniPeriod`.
 *
 * Usage: `<ConnectedTo connections={connections} miniPeriod="12 months" />`
 */
export default function ConnectedTo({
  connections,
  miniPeriod,
}: {
  connections: readonly Connection[]
  /** What the small lines and their changes cover, named once in the head: "12 months". */
  miniPeriod?: string
}) {
  const shown = connections.filter((connection) => connection.basis.trim() !== '')
  if (shown.length === 0) return null
  const groups = INSTRUMENT_GROUPS.flatMap((group) => {
    const rows = shown.filter((connection) => INSTRUMENT_KINDS[connection.kind].group === group)
    return rows.length ? [{ group, rows }] : []
  })
  const lines = shown.some((connection) => connection.mini || connection.change)
  return (
    <nav className={styles.root} aria-label="Connected to" data-connected-to="">
      <ChapterCard heading="h2" title="Connected to" meta={lines ? miniPeriod : undefined}>
        <div className={styles.groups}>
          {groups.map(({ group, rows }) => (
            <section key={group} aria-label={group}>
              <h3 className={styles.group}>{group}</h3>
              <ul className={styles.rows}>
                {rows.map((row) => {
                  const words = (
                    <>
                      <span className={styles.words}>
                        <span className={styles.name}>{row.name}</span>
                        <span className={styles.basis}>{row.basis}</span>
                      </span>
                      {row.mini || row.change ? (
                        <span className={styles.trend}>
                          {row.mini ? <MiniLine values={row.mini} className={styles.mini} /> : null}
                          {row.change ? (
                            <span className={styles.change} data-tone={changeTone(row.change.value, row.change.tone)}>
                              {formatInstrumentChange(row.change)}<span className="sr-only"> {row.change.period}</span>
                            </span>
                          ) : null}
                        </span>
                      ) : null}
                    </>
                  )
                  return (
                    <li key={row.key}>
                      {row.href ? <Link prefetch={false} href={row.href} className={styles.row}>{words}</Link> : <div className={styles.row}>{words}</div>}
                    </li>
                  )
                })}
              </ul>
            </section>
          ))}
        </div>
      </ChapterCard>
    </nav>
  )
}
