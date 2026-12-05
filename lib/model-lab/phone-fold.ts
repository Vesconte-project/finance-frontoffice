/*
 * Phone length on the Lab's read pages (FV-35: one screen plus at most one fold). Below md a
 * list opens only its first items; the rest are marked here and hidden behind "Show N more" by
 * `PhoneMoreList` (components/model-lab/PhoneFold.tsx). A plain module, so server components
 * can mark their items. Nothing is dropped: every item still renders, md and up show them all.
 */

/** Thesis page: runs that open on a phone, from the run index or listed from the thesis. */
export const PHONE_OPEN_RUNS = 2
/** Thesis page: notes that open on a phone, newest first. */
export const PHONE_OPEN_NOTES = 1

/** Marks a list item folded on a phone (inside `PhoneMoreList`) when `folded` is true. */
export const phoneFoldAttr = (folded: boolean): { 'data-phone-fold'?: '' } => (folded ? { 'data-phone-fold': '' } : {})

/** How many items a list folds on a phone. */
export const phoneFoldCount = (count: number, open: number): number => Math.max(0, count - open)
