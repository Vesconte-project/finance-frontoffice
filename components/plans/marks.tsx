/** The site's ring with a tick in it: a line of a plan. */
export function RingTick() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="10" cy="10" r="8.75" />
      <path d="m6.4 10.3 2.5 2.5 4.8-5.3" />
    </svg>
  )
}

/** The tick alone: a cell of the comparison. */
export function Tick() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m2.5 9.6 4 4 8.5-9.2" />
    </svg>
  )
}

/** The tick's other half: the plan does not include this. A known answer, so not the site's missing-value mark. */
export function Dash() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
      <path d="M2.5 9h7" />
    </svg>
  )
}
