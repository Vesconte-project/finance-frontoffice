/**
 * Whether the site measures, in the reader's browser, how it is used. It is off: nothing about
 * usage is stored on the device or sent, and `/api/analytics/event` accepts nothing.
 *
 * Measuring means keeping an id on the device, which needs the reader's choice first. Turning it
 * on takes four things in one change: a choice with equal "Accept" and "Reject" buttons, a check
 * of that choice here, a way to change it later, and new versions of the Privacy and Cookies
 * documents (`lib/legal/documents/`).
 */
export const BROWSER_MEASUREMENT: boolean = false

/** Keys the browser tracker used to write. They are removed while measurement is off. */
export const MEASUREMENT_STORAGE_KEYS = [
  'vesconte_analytics_anon_v1',
  'vesconte_analytics_session_v1',
  'vesconte_analytics_session_touched_v1',
  'vesconte_analytics_debug',
] as const

/** Clears what earlier visits left on the device. */
export function forgetMeasurement(storage: Pick<Storage, 'removeItem'>): void {
  for (const key of MEASUREMENT_STORAGE_KEYS) storage.removeItem(key)
}
