/*
 * One opening of a dialog, from its press to its answer. An answer can arrive after the reader closed
 * the dialog; it may close or open again only the opening that asked for it, never a later one.
 */
export type SheetState = Readonly<{
  open: boolean
  /** Counts the openings. 0 before the first. */
  session: number
}>

export const NEVER_OPENED: SheetState = { open: false, session: 0 }

/** A press on the control: a clean opening, or, while the last one still waits for its answer, that one again. */
export const pressed = (now: SheetState, waiting: boolean): SheetState =>
  waiting && now.session > 0 ? { ...now, open: true } : { open: true, session: now.session + 1 }

export const closedBy = (now: SheetState, session: number): SheetState =>
  now.open && now.session === session ? { ...now, open: false } : now

export const reopenedBy = (now: SheetState, session: number): SheetState =>
  !now.open && now.session === session ? { ...now, open: true } : now
