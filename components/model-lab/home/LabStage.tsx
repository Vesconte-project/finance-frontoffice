import type { ReactNode } from 'react'
import RankingsUniverse from '@/components/picks/RankingsUniverse'
import styles from './LabStage.module.css'

/**
 * The Lab home's frame: the market universe behind the site header and the home's head,
 * the content over it. The same sky the rankings and the calendar keep, seeded for the Lab
 * and about no company (`subject={false}`). It fades out at the bottom of the element marked
 * `data-rankings-band` and turns around the one marked `data-rankings-anchor` (`LabPivot`).
 */
export default function LabStage({ children }: { children: ReactNode }) {
  return (
    <div className={styles.stage} data-lab-stage="">
      <RankingsUniverse seed="model-lab" subject={false} />
      <div className="space-y-6">{children}</div>
    </div>
  )
}

/** The universe's pivot, inside a positioned head element. */
export function LabPivot() {
  return <span className={styles.pivot} data-rankings-anchor="" aria-hidden="true" />
}
