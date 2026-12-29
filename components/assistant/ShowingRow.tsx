import { ASSISTANT_COPY as COPY } from '@/lib/assistant-copy'
import styles from './AssistantPanel.module.css'
import { isOpening, type Place } from './place'
import { Star } from './Star'

/** The place on the page now, whoever moved it, and the way back. */
export function ShowingRow({ place, onBack }: { place: Place; onBack: (() => void) | null }) {
  return (
    <div className={styles.showing} data-assistant-place="">
      <Star size={16} />
      <p>{place.missing ? '' : `${isOpening(place) ? COPY.opening : COPY.showing} `}<strong>{place.missing ? place.name : place.destination.label}</strong>{place.missing ? `: ${place.missing.charAt(0).toLowerCase()}${place.missing.slice(1)}` : ''}</p>
      {onBack ? <button type="button" className={styles.action} onClick={onBack}>{COPY.back}</button> : null}
    </div>
  )
}
