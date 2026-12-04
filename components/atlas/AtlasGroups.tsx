'use client'

import { X } from 'lucide-react'
import PromptPanel from '@/components/ui/PromptPanel'
import { buttonClass } from '@/components/ui/Button'
import type { AtlasGroup } from '@/lib/atlas-pro'
import { stateCopy } from '@/lib/state-copy'
import base from './AtlasExplorer.module.css'
import styles from './AtlasPro.module.css'

/**
 * Groups (pro-spec §7): companies the reader saved together from a selection, kept in this
 * browser. Opened from the tool rail, beside it, as the notebook is.
 */
export default function AtlasGroups({ groups, stored, onSelect, onDelete, onStartSelecting, onClose }: {
  groups: AtlasGroup[]
  /** False when the browser refused to keep them: they last for this visit only. */
  stored: boolean
  onSelect: (group: AtlasGroup) => void
  onDelete: (group: AtlasGroup) => void
  onStartSelecting: () => void
  onClose: () => void
}) {
  const empty = stateCopy('atlas.groups.empty')
  return (
    <section id="atlas-groups" className={base.sheet} aria-labelledby="atlas-groups-title" data-lenis-prevent="">
      <div className={styles.dockHead}>
        <h2 id="atlas-groups-title">Groups</h2>
        <button type="button" className={styles.dockClose} onClick={onClose} aria-label="Close groups"><X size={15} aria-hidden="true" /></button>
      </div>
      {stored ? null : <p className={styles.muted}>Kept for this visit only.</p>}
      {groups.length ? (
        <ul className={styles.rows}>
          {groups.map((group) => (
            <li key={group.id} className={styles.row}>
              <b>{group.name}</b>
              <span className={styles.rowActions}>
                <button type="button" onClick={() => onSelect(group)} aria-label={`Select ${group.name}`}>Select</button>
                <button type="button" onClick={() => onDelete(group)} aria-label={`Delete ${group.name}`}>Delete</button>
              </span>
              <small>{group.members.length} companies · {group.members.slice(0, 6).join(' · ')}{group.members.length > 6 ? ' …' : ''}</small>
            </li>
          ))}
        </ul>
      ) : (
        <PromptPanel
          surface={empty.surface}
          status={empty.status}
          statusLabel={empty.statusLabel}
          title={empty.title}
          description={empty.description}
          actions={<button type="button" className={buttonClass({ size: 'sm' })} onClick={onStartSelecting}>{empty.primary}</button>}
        />
      )}
    </section>
  )
}
