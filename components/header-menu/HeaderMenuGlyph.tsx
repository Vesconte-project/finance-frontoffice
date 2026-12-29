/**
 * A header menu destination's mark: a few nodes and edges in the constellation
 * language of PromptPanel and the homepage network, one node in the accent.
 * Static and decorative; the label beside it names the destination.
 */
import type { ReactNode } from 'react'
import type { HeaderMenuGlyphName } from '@/components/header-menu/header-menus'

type Point = readonly [number, number]

function Edges({ points }: { points: readonly Point[] }) {
  return <polyline className="header-glyph__edge" points={points.map(([x, y]) => `${x},${y}`).join(' ')} />
}

function Node({ at, r = 1.7, accent = false }: { at: Point; r?: number; accent?: boolean }) {
  return <circle className={accent ? 'header-glyph__node header-glyph__node--accent' : 'header-glyph__node'} cx={at[0]} cy={at[1]} r={r} />
}

/* Five points of a star, top first, around (12, 12.6). */
const STAR: Point[] = [0, 1, 2, 3, 4].map((i) => {
  const angle = -Math.PI / 2 + (i * 2 * Math.PI) / 5
  return [Number((12 + 8.6 * Math.cos(angle)).toFixed(2)), Number((12.6 + 8.6 * Math.sin(angle)).toFixed(2))] as const
})

const GLYPHS: Record<HeaderMenuGlyphName, ReactNode> = {
  // One steady climb across the whole width: years, not days.
  'long-term': (
    <>
      <Edges points={[[3, 19], [9, 15.5], [15, 11], [21, 5]]} />
      <Node at={[3, 19]} />
      <Node at={[9, 15.5]} />
      <Node at={[15, 11]} />
      <Node at={[21, 5]} r={2.2} accent />
    </>
  ),
  // Equal payments standing on one base.
  income: (
    <>
      <line className="header-glyph__edge header-glyph__edge--faint" x1={3} y1={19.5} x2={21} y2={19.5} />
      <line className="header-glyph__edge" x1={6} y1={19.5} x2={6} y2={11} />
      <line className="header-glyph__edge" x1={12} y1={19.5} x2={12} y2={11} />
      <line className="header-glyph__edge" x1={18} y1={19.5} x2={18} y2={11} />
      <Node at={[6, 11]} />
      <Node at={[12, 11]} />
      <Node at={[18, 11]} r={2.2} accent />
    </>
  ),
  // Short, quick moves.
  'short-term': (
    <>
      <Edges points={[[3, 15], [7.5, 8], [12, 16.5], [16.5, 9.5], [21, 12]]} />
      <Node at={[3, 15]} />
      <Node at={[7.5, 8]} />
      <Node at={[12, 16.5]} />
      <Node at={[16.5, 9.5]} />
      <Node at={[21, 12]} r={2.2} accent />
    </>
  ),
  // Ten names drawn from one sector.
  week: (
    <>
      <Edges points={[[5, 18], [12, 6], [19, 18]]} />
      <line className="header-glyph__edge header-glyph__edge--faint" x1={5} y1={18} x2={19} y2={18} />
      <Node at={[12, 6]} r={2.2} accent />
      <Node at={[5, 18]} />
      <Node at={[19, 18]} />
      <Node at={[8.5, 12]} r={1.2} />
      <Node at={[15.5, 12]} r={1.2} />
      <Node at={[12, 18]} r={1.2} />
    </>
  ),
  // Dated events on a grid.
  calendar: (
    <>
      <line className="header-glyph__edge" x1={3} y1={5} x2={21} y2={5} />
      {[10, 15, 20].flatMap((y) => [5, 12, 19].map((x) => (
        <Node key={`${x}-${y}`} at={[x, y]} r={x === 12 && y === 15 ? 2.2 : 1.3} accent={x === 12 && y === 15} />
      )))}
    </>
  ),
  // Companies in an order: each reaches a little further than the next.
  companies: (
    <>
      <line className="header-glyph__edge" x1={3} y1={5.5} x2={20} y2={5.5} />
      <line className="header-glyph__edge" x1={3} y1={12} x2={14} y2={12} />
      <line className="header-glyph__edge" x1={3} y1={18.5} x2={8.5} y2={18.5} />
      <Node at={[20, 5.5]} r={2.2} accent />
      <Node at={[14, 12]} />
      <Node at={[8.5, 18.5]} />
    </>
  ),
  // The star you press to follow a company, drawn as a constellation.
  watchlist: (
    <>
      <Edges points={[STAR[0], STAR[2], STAR[4], STAR[1], STAR[3], STAR[0]]} />
      <Node at={STAR[0]} r={2.2} accent />
      <Node at={STAR[1]} />
      <Node at={STAR[2]} />
      <Node at={STAR[3]} />
      <Node at={STAR[4]} />
    </>
  ),
  // A question looked into.
  research: (
    <>
      <circle className="header-glyph__edge" cx={10.5} cy={10.5} r={6.5} />
      <line className="header-glyph__edge" x1={15.2} y1={15.2} x2={20.5} y2={20.5} />
      <Node at={[10.5, 10.5]} r={2.2} accent />
      <Node at={[20.5, 20.5]} />
    </>
  ),
  // A change spreading out from one node.
  alerts: (
    <>
      <path className="header-glyph__edge" d="M11 7.5 A6 6 0 0 1 11 16.5" />
      <path className="header-glyph__edge header-glyph__edge--faint" d="M14.5 4 A10 10 0 0 1 14.5 20" />
      <Node at={[7, 12]} r={2.2} accent />
      <Node at={[19.2, 8]} r={1.3} />
      <Node at={[19.2, 16]} r={1.3} />
    </>
  ),
  // One idea branching into the variants tested on history.
  lab: (
    <>
      <Edges points={[[20, 4.5], [12, 7], [4, 12], [12, 17], [20, 19.5]]} />
      <line className="header-glyph__edge" x1={12} y1={7} x2={20} y2={10.5} />
      <Node at={[4, 12]} />
      <Node at={[12, 7]} />
      <Node at={[12, 17]} />
      <Node at={[20, 4.5]} r={1.3} />
      <Node at={[20, 10.5]} r={1.3} />
      <Node at={[20, 19.5]} r={2.2} accent />
    </>
  ),
}

export default function HeaderMenuGlyph({ name }: { name: HeaderMenuGlyphName }) {
  return (
    <span className="site-header__tile-glyph" aria-hidden="true">
      <svg className="header-glyph" viewBox="0 0 24 24" focusable="false">
        {GLYPHS[name]}
      </svg>
    </span>
  )
}
