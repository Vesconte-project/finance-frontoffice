/**
 * A thesis's path against its benchmark, at the size of a line: the thesis in solid
 * ink, the benchmark dashed. Each line is drawn on the pair's own scale, so it shows
 * the shape of the path, not a level to compare across rows.
 */
export default function Sparkline({
  thesis,
  benchmark,
  width = 150,
  height = 44,
  label = 'The thesis against the benchmark, small chart',
  className,
}: {
  thesis: readonly number[]
  benchmark: readonly number[]
  width?: number
  height?: number
  label?: string
  className?: string
}) {
  const W = width
  const H = height
  const all = [...thesis, ...benchmark]
  const lo = Math.min(...all)
  const hi = Math.max(...all)
  const path = (a: readonly number[]) => a.map((v, i) => `${i ? 'L' : 'M'}${((i / Math.max(1, a.length - 1)) * W).toFixed(1)} ${(H - 3 - ((v - lo) / (hi - lo || 1)) * (H - 6)).toFixed(1)}`).join(' ')
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} role="img" aria-label={label} className={className}>
      <path d={path(benchmark)} fill="none" stroke="var(--line-strong)" strokeWidth="1.2" strokeDasharray="3 2" />
      <path d={path(thesis)} fill="none" stroke="var(--text)" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  )
}
