import type { MouseEvent } from 'react'
import Link from 'next/link'
import { PANEL_TITLES, panelHref, type PanelKey } from './panels'
import styles from './Contents.module.css'

type ContentsProps = Readonly<{
  /** The panels in the order they stand below. */
  panels: readonly PanelKey[]
  base: string
  query: string
  follow: (panel: PanelKey) => (event: MouseEvent) => void
}>

/** One quiet line to the panels the first screen does not show, in their own order. The plan is always in sight under it. */
export default function Contents({ panels, base, query, follow }: ContentsProps) {
  return (
    <nav className={styles.contents} aria-label="Parts of the account" data-on-sky="">
      <ul>
        {panels.filter((panel) => panel !== 'plan').map((panel) => (
          <li key={panel} data-panel={panel}>
            <Link href={panelHref(panel, base, query)} prefetch={false} scroll={false} onClick={follow(panel)}>{PANEL_TITLES[panel]}</Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
