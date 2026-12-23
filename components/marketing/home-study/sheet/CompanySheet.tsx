import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { plotPercent } from '@/lib/chart-labels'
import { FLOW_DESCRIPTION, NARROW_FLOW, WIDE_FLOW, YEAR, billions, type FlowDrawing } from './money-flow'
import styles from './CompanySheet.module.css'

function Flow({ drawing, shape }: { drawing: FlowDrawing; shape: 'wide' | 'narrow' }) {
  const { width, height, bar, nodes, bands } = drawing
  return (
    <div className={styles.flow} data-shape={shape}>
      <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" aria-hidden="true" focusable="false">
        {bands.map((band) => <path key={band.key} d={band.path} className={styles.band} data-tone={band.tone} />)}
        {nodes.map((node) => (
          <rect key={node.id} x={node.x} y={node.top} width={bar} height={Math.max(node.height, 2)} className={styles.bar} data-tone={node.tone} />
        ))}
      </svg>
      <ul className={styles.names}>
        {nodes.map((node) => {
          const top = node.label === 'above' ? node.top : node.label === 'below' ? node.top + node.height : node.labelY
          const left = node.label === 'above' || node.label === 'below' ? node.x : node.x + bar
          return (
            <li key={node.id} className={styles.name} data-label={node.label} style={{ top: plotPercent(top, height), left: plotPercent(left, width) }}>
              <span>{node.name}</span> <strong>{billions(node.value)}</strong>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/** One company's page, opened at the question the headline asks. Real figures from the filed report. */
export default function CompanySheet() {
  return (
    <article className={styles.sheet}>
      <header className={styles.head}>
        <h2>Apple</h2>
        <span className={styles.plate}>AAPL</span>
        <p>Fiscal {YEAR.fiscalYear}, US dollars</p>
      </header>
      <figure className={styles.body} aria-label={FLOW_DESCRIPTION}>
        <Flow drawing={WIDE_FLOW} shape="wide" />
        <Flow drawing={NARROW_FLOW} shape="narrow" />
      </figure>
      <footer className={styles.foot}>
        <p>Apple’s annual report, filed Nov 3, 2026</p>
        <Link prefetch={false} href="/stocks/AAPL">Open Apple’s page<ArrowRight aria-hidden="true" strokeWidth={1.5} /></Link>
      </footer>
    </article>
  )
}
