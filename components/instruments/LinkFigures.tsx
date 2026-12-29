'use client'

import ChartTable from '@/components/charts/ChartTable'
import { countedWords, linkValue, luckOf, rangeWords, type Link } from '@/lib/instruments/links'
import styles from './LinkFigures.module.css'

/**
 * What stands under every list of links: what its ranges and its luck count, and one step below each figure by its exact name.
 *
 * Usage: `<LinkFigures caption="Links with oil" each="Months" rows={rows.map(({ id, name, link }) => ({ key: id, name, link }))} />`
 */
export default function LinkFigures({ caption, each, rows }: { caption: string; /** What the changes are of: "Weeks". */ each: 'Weeks' | 'Months' | 'Days'; rows: readonly { key: string; name: string; link: Link }[] }) {
  const counted = countedWords(rows.map(({ link }) => link))
  if (!rows.length) return null
  return (
    <div className={styles.root}>
      {counted ? <p>{counted}</p> : null}
      <ChartTable
        caption={caption} label="Exact figures"
        head={['', 'Rank correlation (Spearman)', 'Range', 'Lists of 100 whose ranges hold', 'Luck, of 100', 'Compared', each, 'Separate ones']}
        rows={() => rows.map(({ key, name, link }) => ({ key, cells: [name, linkValue(link.value), rangeWords(link) ?? 'Not measured', link.right ?? 'Not measured', link.luck === null ? 'Not measured' : luckOf(link.luck), link.compared ?? 'Not measured', link.rows, link.cases ?? 'Not measured'] }))}
      />
    </div>
  )
}
