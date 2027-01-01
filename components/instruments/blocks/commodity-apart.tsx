'use client'

import InstrumentPanel from '@/components/instruments/InstrumentPanel'
import styles from './Market.module.css'
import type { MarketLine } from '@/lib/instruments/markets'

/** The line by month, or null without one: its title and what is said under its figures can take a row more. While it is not known there is room for what can be said. */
export type Placed = { line: MarketLine | null | undefined }

/** In place of figures that will not come: why, and not that they are being built. */
export const Apart = ({ from, room, within }: { from: string; room: string; /** Where `room` is told, for one that keeps that of the figures. */ within: string }) => (
  <div className={within}><InstrumentPanel state="notice" minHeight={room}><p className={styles.none}>The monthly price is of the front contract, and one contract gives way to the next. Its changes include the step between the two, so they are not compared with {from}.</p></InstrumentPanel></div>
)
/** The room of one that has this to say is that of its words, when it is known before the answer. */
export const APART = '9rem'
