import type { ReactNode } from 'react'
import SourcesLink from '../../next/sources/SourcesLink'
import Credit from '../../one/Credit'
import styles from './Caption.module.css'

/** The credit of open maps, as short as its owners allow it: for a phone's one line. */
export const osmShort = <a href="https://www.openstreetmap.org/copyright">©&nbsp;OpenStreetMap</a>

/**
 * The credit of a picture, in one line on every screen: the place, whose data it is, and the way to its sources, which say
 * the rest. `figures`: the reports its numbers are from, where it has any. `short`: the same on a phone, about 40 letters.
 */
export default function Caption({ place, figures, data, short, id, of }: { place: string; figures?: ReactNode; data: ReactNode; short: ReactNode; id: string; of: string }) {
  const sources = <SourcesLink id={id} of={of} />
  return <Credit className={styles.credit} short={<>{short}. {sources}</>}>{place}. {figures ? <>Figures: {figures}. </> : null}Data: {data}. {sources}</Credit>
}
