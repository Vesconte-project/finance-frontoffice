const LINE = { width: 220, height: 44, pad: 3 }

export const yearLabel = (span: string | undefined) => (!span || span === '1Y' ? 'Price over one year' : `Price ${span}`)

/** The past year of a price. Without a label it is decorative: the change beside it says the same. */
export default function YearLine({ line, label, className }: { line: readonly number[]; label?: string; className?: string }) {
  const low = Math.min(...line)
  const range = Math.max(...line) - low || 1
  const points = line.map((close, index) => {
    const x = (index / (line.length - 1)) * LINE.width
    const y = LINE.height - LINE.pad - ((close - low) / range) * (LINE.height - LINE.pad * 2)
    return `${x.toFixed(1)} ${y.toFixed(1)}`
  })
  return (
    <svg
      className={className}
      viewBox={`0 0 ${LINE.width} ${LINE.height}`}
      preserveAspectRatio="none"
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    >
      <path d={`M${points.join('L')}`} vectorEffect="non-scaling-stroke" />
    </svg>
  )
}
