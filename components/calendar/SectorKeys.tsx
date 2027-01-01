import { CALENDAR_SECTORS, type SectorKey } from '@/lib/calendar-model'
import styles from './CalendarWeek.module.css'

/** What each colour is. Pressing one keeps that sector alone; pressing it again brings the rest back. */
export default function SectorKeys({ sector, onSector }: { sector: SectorKey | null; onSector: (sector: SectorKey | null) => void }) {
  return (
    <div className={styles.sectors} role="group" data-one-of="" aria-label="Sector">
      {CALENDAR_SECTORS.map((item) => (
        <button key={item.key} type="button" data-sector={item.key} aria-pressed={item.key === sector} onClick={() => onSector(item.key === sector ? null : item.key)} data-analytics-id="calendar_sector" data-analytics-value={item.key}>
          <i className={styles.dot} aria-hidden="true" />{item.label}
        </button>
      ))}
    </div>
  )
}
