import type { ReactNode } from 'react'
import type { Kind } from '@/lib/model-lab/question/types'

/** The small picture on the card of a kind of question. */
export type KindPictureProps = Readonly<{ kind: Kind }>

const GREY = 'var(--network-node)'
const PICTURES: Readonly<Record<Kind, ReactNode>> = {
  together: <><path d="M3 26C14 26 16 12 28 14S44 24 54 12S68 8 73 6" stroke="currentColor" strokeWidth="2" /><path d="M3 31C14 31 16 18 28 20S44 30 54 18S68 14 73 12" stroke={GREY} strokeWidth="1.6" /></>,
  first: <><path d="M3 28H20C28 28 28 8 36 8H73" stroke="currentColor" strokeWidth="2" /><path d="M3 32H40C48 32 48 13 56 13H73" stroke={GREY} strokeWidth="1.6" /></>,
  after: <><path d="M26 3V31" stroke={GREY} strokeWidth="1.6" strokeDasharray="3 3" /><path d="M3 22L12 19L20 23L26 21L36 11L46 14L56 8L73 12" stroke="currentColor" strokeWidth="2" /></>,
  forecast: <><path d="M3 24L14 18L24 22L36 12L46 16" stroke={GREY} strokeWidth="1.6" /><path d="M46 16L66 7" stroke="currentColor" strokeWidth="2" strokeDasharray="4 3" /><circle cx="69" cy="6" r="4" fill="currentColor" /></>,
  money: <>{[[4, 21], [20, 16], [36, 18]].map(([x, y]) => <rect key={x} x={x} y={y} width="11" height={31 - y} rx="1.5" fill={GREY} />)}<rect x="52" y="8" width="11" height="23" rx="1.5" fill="currentColor" /></>,
}

/** In the colour of the text around it: the card that is chosen gives it the accent. */
export default function KindPicture({ kind }: KindPictureProps) {
  return <svg width="76" height="34" viewBox="0 0 76 34" fill="none" aria-hidden="true" style={{ display: 'block', maxWidth: '100%', height: 'auto' }}>{PICTURES[kind]}</svg>
}
