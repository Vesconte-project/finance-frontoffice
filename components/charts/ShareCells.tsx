import styles from './ShareCells.module.css'

/**
 * A share of a whole as a hundred cells, filled from the left: "31 of every 100" at a glance.
 * One cell is 1%. The figure itself stands beside it, in a `LeadStat`.
 *
 * Usage: `<ShareCells ariaLabel="Largest 10, 31% of the fund" share={31.4} />`
 */
export default function ShareCells({ share, ariaLabel }: { /** 0 to 100. */ share: number; ariaLabel: string }) {
  const filled = Math.round(Math.min(100, Math.max(0, share)))
  return (
    <div className={styles.cells} role="img" aria-label={ariaLabel} data-share-cells={filled}>
      {Array.from({ length: 100 }, (_, index) => <i key={index} data-filled={index < filled || undefined} />)}
    </div>
  )
}
