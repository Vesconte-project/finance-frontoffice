import Link from 'next/link'
import { formatFullDay } from '@/lib/format-date'
import { filingUrl } from './filing'
import { OWNERS, OWNERS_BEFORE, PER_SHARE, TALL, TALL_FLOW, usd, WIDE, WIDE_FLOW, YEAR, YEAR_BEFORE, type Band, type Bar } from './flow'
import styles from './AppleSheet.module.css'

const FILED = formatFullDay(YEAR.filed)
const FILING = filingUrl(320193, YEAR.accession)

/** What it earns, owes and pays, in the order the page's title names them. */
const FIGURES = [
  { label: 'Net profit', value: usd(YEAR.netIncome), before: usd(YEAR_BEFORE.netIncome), statement: 'Income statement' },
  { label: 'Debt', value: usd(OWNERS.debt), before: usd(OWNERS_BEFORE.debt), statement: 'Balance sheet' },
  { label: 'Dividend per share', value: `$${PER_SHARE.now}`, before: `$${PER_SHARE.before}`, statement: 'Statement of equity' },
]

function bandPath({ start, end, a, b }: Band, down: boolean) {
  const middle = (start + end) / 2
  const at = (along: number, across: number) => (down ? `${across.toFixed(1)} ${along}` : `${along} ${across.toFixed(1)}`)
  return `M${at(start, a[0])}C${at(middle, a[0])} ${at(middle, b[0])} ${at(end, b[0])}L${at(end, b[1])}C${at(middle, b[1])} ${at(middle, a[1])} ${at(start, a[1])}Z`
}

/** Names stand to the right of their bars, in the middle; two of them higher, whole on the first band that leaves. */
const RAISED: Record<string, number> = { sales: 40, cost: 28, net: 22 }

function AcrossBar({ bar: { key, label, value, tone, along, from, to } }: { bar: Bar }) {
  const x = along + WIDE.bar + 10
  return (
    <g data-tone={tone}>
      <rect x={along} y={from} width={WIDE.bar} height={to - from} />
      <text x={x} y={(from + to) / 2 - (RAISED[key] ?? 3)}>{label}<tspan x={x} dy="20">{usd(value)}</tspan></text>
    </g>
  )
}

/** A bar wide enough carries its name on the band that reaches it; a narrow one ends there, and the name goes under. */
function DownBar({ bar: { key, label, value, tone, along, from, to } }: { bar: Bar }) {
  const above = to - from > 80, x = key === 'sales' || !above ? from : from + 4
  return (
    <g data-tone={tone}>
      <rect x={from} y={along} width={to - from} height={TALL.bar} />
      <text x={x} y={above ? along - 25 : along + TALL.bar + 18}>{label}<tspan x={x} dy="17">{usd(value)}</tspan></text>
    </g>
  )
}

function Flow({ down = false }: { down?: boolean }) {
  const { bars, bands } = down ? TALL_FLOW : WIDE_FLOW, { width, height } = down ? TALL : WIDE, Bar = down ? DownBar : AcrossBar
  return (
    <svg className={down ? styles.down : styles.across} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`Apple’s fiscal ${YEAR.fiscalYear}, in US dollars: ${bars.map(({ label, value }) => `${label} ${usd(value)}`).join(', ')}.`}>
      {bands.map((band) => <path key={band.key} data-tone={band.tone} d={bandPath(band, down)} />)}
      {bars.map((bar) => <Bar key={bar.key} bar={bar} />)}
    </svg>
  )
}

/** One company opened: what it earns, owes and pays, each with its source, and where its sales went. */
export default function AppleSheet() {
  return (
    <article className={styles.sheet} aria-label="Apple">
      <header>
        <h3>Apple</h3>
        <p>Fiscal year ended {formatFullDay(YEAR.periodEnd)}, US dollars</p>
      </header>
      <div className={styles.body}>
        <dl className={styles.figures}>
          {FIGURES.map(({ label, value, before, statement }) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>
                <strong>{value}</strong>
                <span>{before} a year earlier</span>
                <a href={FILING} rel="noreferrer">{statement}, filed {FILED}</a>
              </dd>
            </div>
          ))}
        </dl>
        <div className={styles.flow}>
          <Flow />
          <Flow down />
        </div>
      </div>
      <footer>
        <p>Apple’s annual report, filed {FILED}. Net profit includes {usd(YEAR.otherIncome)} of other income.</p>
        <Link prefetch={false} href="/stocks/AAPL">Open Apple</Link>
      </footer>
    </article>
  )
}
