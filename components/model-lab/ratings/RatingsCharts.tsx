import { formatDayRange, formatMonth, formatYearTick } from '@/lib/format-date'
import { boardElement } from '@/lib/model-lab/board-elements'
import { percent } from '@/lib/model-lab/runs-view'
import { rankGaps, ranks, type Quadrant, type RatingsComparison, type RatingWeight } from '@/lib/model-lab/ratings'
import { cn } from '@/lib/utils'

/*
 * The RatingsVsModels charts (round-3 board), drawn from `RatingsComparison` only. Each one is
 * called with its served part; the page draws "Being built" in its place when the part is null.
 * Ink for both sides, the accent for the learned and average marks only (FV-35: colour is a mark).
 * Every mark has a <title> for hover and focus, and every glyph has its key on screen.
 */

const EYEBROW = 'font-mono text-[12px] uppercase tracking-[0.12em] text-content-muted'
const points = (value: number) => `${percent(value).replace('%', '')} pts`

/** Today, ranked: the rating's order on the left, the model's on the right; bold where they are 3 or more places apart. */
export function TodayRanked({ stocks, rating, model }: { stocks: NonNullable<RatingsComparison['ranked']>; rating: string; model: string }) {
  // Drawn for its width: the board's layout from md up, a narrow one on a phone, never a sideways scroll.
  return (
    <>
      <figure className="min-w-0 max-md:hidden" {...boardElement('ratings.today-ranked')}>
        <RankedSlope stocks={stocks} rating={rating} model={model} W={760} lx={190} rx={470} gapAt={720} name={36} />
      </figure>
      <figure className="min-w-0 md:hidden" {...boardElement('ratings.today-ranked')}>
        <RankedSlope stocks={stocks} rating={rating} model={model} W={340} lx={104} rx={224} gapAt={null} name={16} />
      </figure>
    </>
  )
}

function RankedSlope({ stocks, rating, model, W, lx, rx, gapAt, name }: { stocks: NonNullable<RatingsComparison['ranked']>; rating: string; model: string; W: number; lx: number; rx: number; gapAt: number | null; name: number }) {
  const left = ranks(stocks, (s) => s.score)
  const right = ranks(stocks, (s) => s.chance)
  const gaps = rankGaps(stocks)
  const ROW = 40
  const TOP = 56
  const H = TOP + stocks.length * ROW
  const y = (rank: number) => TOP + (rank - 1) * ROW + 10
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`${rating} ranking beside ${model}, today`}>
      <text x={lx} y={14} textAnchor="end" className="fill-[var(--text)] text-[12px] font-medium">{rating}</text>
      <text x={lx} y={30} textAnchor="end" className="fill-[var(--text-muted)] text-[12px]">score 0–100</text>
      <text x={rx} y={14} className="fill-[var(--text)] text-[12px] font-medium">{truncate(model, name)}</text>
      <text x={rx} y={30} className="fill-[var(--text-muted)] text-[12px]">{gapAt === null ? 'chance' : 'chance of beating the benchmark'}</text>
      {gapAt !== null ? <text x={gapAt} y={30} textAnchor="end" className="fill-[var(--text-muted)] text-[12px]">Gap</text> : null}
      {stocks.map((s) => {
        const a = left.get(s.symbol)!
        const b = right.get(s.symbol)!
        const gap = gaps.get(s.symbol) ?? 0
        const bold = gap >= 3
        return (
          <g key={s.symbol}>
            <title>{`${s.symbol}: ${rating} ${s.score}, ${a} of ${stocks.length}; model ${s.chance.toFixed(2)}, ${b} of ${stocks.length}${bold ? `; ${gap} places apart` : ''}`}</title>
            <line x1={lx + 14} y1={y(a)} x2={rx - 14} y2={y(b)} stroke={bold ? 'var(--text)' : 'var(--text-small)'} strokeWidth={bold ? 2 : 1} />
            <circle cx={lx + 14} cy={y(a)} r={4} fill="var(--text)" />
            <circle cx={rx - 14} cy={y(b)} r={4} fill="var(--surface)" stroke="var(--text)" strokeWidth={1.5} />
            <text x={gapAt === null ? 2 : 30} y={y(a) + 4} className="fill-[var(--text-muted)] font-mono text-[12px]">{a}</text>
            <text x={lx} y={y(a) + 4} textAnchor="end" className={cn('font-mono text-[13px]', bold ? 'fill-[var(--text)] font-medium' : 'fill-[var(--text-secondary)]')}>{`${s.symbol} ${s.score}`}</text>
            <text x={rx} y={y(b) + 4} className={cn('font-mono text-[13px]', bold ? 'fill-[var(--text)] font-medium' : 'fill-[var(--text-secondary)]')}>{`${s.chance.toFixed(2)} ${s.symbol}`}</text>
            {bold && gapAt !== null ? <text x={gapAt} y={y(b) + 4} textAnchor="end" className="fill-[var(--text)] font-mono text-[12px]">{`${gap} places`}</text> : null}
          </g>
        )
      })}
    </svg>
  )
}

const truncate = (text: string, n: number) => (text.length > n ? `${text.slice(0, n - 1)}…` : text)

/** How each one reads: the rating's fixed weights, and the model's heaviest features. */
export function WeightsBars({ weights }: { weights: readonly RatingWeight[] }) {
  return (
    <div>
      <div className="flex gap-[3px]" role="img" aria-label={weights.map((w) => `${w.part} ${w.weight}%`).join(', ')}>
        {weights.map((w, i) => <span key={w.part} className="h-[6px] rounded-full" style={{ width: `${w.weight}%`, background: i === 0 ? 'var(--text)' : 'var(--text-small)' }} />)}
      </div>
      <dl className="mt-3 space-y-1.5 text-[14px]">
        {weights.map((w) => (
          <div key={w.part} className="flex justify-between"><dt className="text-content-secondary">{w.part}</dt><dd className="font-mono tabular-nums text-content-primary">{w.weight}%</dd></div>
        ))}
      </dl>
    </div>
  )
}

export function FeatureBars({ features }: { features: NonNullable<RatingsComparison['features']> }) {
  const max = Math.max(...features.top.map((f) => f.weight), 0.01)
  return (
    <div>
      <p className="text-caption text-content-muted">Top {features.top.length} of {features.total} features by weight</p>
      <ul className="mt-2.5 space-y-2">
        {features.top.map((f) => (
          <li key={f.feature} className="grid grid-cols-[6.5rem_minmax(0,1fr)_2.5rem] items-center gap-3" title={`${f.feature}: ${f.weight.toFixed(2)}`}>
            <span className="font-mono text-[13px] text-content-secondary">{f.feature}</span>
            <span className="h-[4px] rounded-full bg-[var(--text)]" style={{ width: `${(f.weight / max) * 100}%` }} />
            <span className="text-right font-mono text-[13px] tabular-nums text-content-primary">{f.weight.toFixed(2)}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Who was right afterwards: four cells, rating top or bottom half × model in or out. */
export function Afterwards({ data, rating }: { data: NonNullable<RatingsComparison['afterwards']>; rating: string }) {
  const max = Math.max(...[data.both, data.onlyRating, data.onlyModel, data.neither].map((q) => Math.abs(q.points)), 0.1)
  const cell = (title: string, q: Quadrant, emphasis: boolean) => (
    <div className={cn('flex min-h-[104px] flex-col justify-between rounded-md border px-4 py-3', emphasis ? 'border-[var(--line-strong)]' : 'border-[var(--line)]')} data-quadrant={title}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-2">
        <span className="text-[14px] text-content-primary">{title}</span>
        <span className="font-mono text-[12px] text-content-muted">{q.cases} cases</span>
      </div>
      <p className={cn('mt-1 font-mono text-[22px] tabular-nums', q.points < 0 ? 'text-[var(--down)]' : 'text-[var(--up)]')}>{points(q.points)}</p>
      <div className="relative mt-2 h-[8px]" aria-hidden="true">
        <span className="absolute left-1/2 top-0 h-full w-px bg-[var(--line-strong)]" />
        <span className="absolute top-[1px] h-[6px] rounded-[2px] bg-[var(--text)]" style={q.points >= 0 ? { left: '50%', width: `${(q.points / max) * 30}%` } : { right: '50%', width: `${(-q.points / max) * 30}%` }} />
      </div>
    </div>
  )
  return (
    <div {...boardElement('ratings.afterwards')}>
      <p className="text-caption text-content-muted">Return against the stocks’ average, {formatDayRange(data.from, data.to)}</p>
      <div className="mt-4 grid grid-cols-[7.5rem_minmax(0,1fr)_minmax(0,1fr)] gap-2 text-caption text-content-muted">
        <span />
        <span className="text-center">Model: in</span>
        <span className="text-center">Model: out</span>
        <span className="self-center">Rating: top half</span>
        {cell('Both liked', data.both, false)}
        {cell(`Only ${rating} liked`, data.onlyRating, true)}
        <span className="self-center">Rating: bottom half</span>
        {cell('Only the model liked', data.onlyModel, true)}
        {cell('Neither liked', data.neither, false)}
      </div>
    </div>
  )
}

/** More than luck: where they disagreed, how often each was right, against the band chance alone gives. */
export function Luck({ data, rating, model }: { data: NonNullable<RatingsComparison['luck']>; rating: string; model: string }) {
  const track = (name: string, right: number) => {
    const share = right / data.cases
    const within = share >= data.chanceLow && share <= data.chanceHigh
    return (
      <div className="space-y-1.5" data-luck-track={name}>
        <p className="text-[14px] text-content-secondary">
          Where they disagreed, <span className="text-content-primary">{name}</span> was right <span className="font-mono text-content-primary">{right} of {data.cases}</span>
        </p>
        <div className="grid grid-cols-[minmax(0,1fr)_6rem] items-center gap-3">
          <div className="relative h-6" role="img" aria-label={`${Math.round(share * 100)}%, chance band ${Math.round(data.chanceLow * 100)}% to ${Math.round(data.chanceHigh * 100)}%`}>
            <span className="absolute left-0 right-0 top-1/2 h-px bg-[var(--line-strong)]" />
            <span className="absolute top-[5px] h-[14px] border border-dashed border-[var(--text-small)]" style={{ left: `${data.chanceLow * 100}%`, width: `${(data.chanceHigh - data.chanceLow) * 100}%` }} />
            <span className="absolute left-1/2 top-[3px] h-[18px] w-px bg-[var(--text-small)]" />
            <span className="absolute top-[7px] h-[10px] w-[10px] -translate-x-1/2 rounded-full border-2 border-[var(--surface)] bg-[var(--text)]" style={{ left: `${share * 100}%` }} />
          </div>
          <span className="text-caption text-content-muted">{within ? 'Within chance' : 'Beyond chance'}</span>
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)_6rem] gap-3 font-mono text-[12px] text-content-muted"><span className="flex justify-between"><span>0%</span><span>50%</span><span>100%</span></span></div>
      </div>
    )
  }
  return (
    <div className="space-y-4" {...boardElement('ratings.luck')}>
      <p className="text-caption text-content-muted">The same {data.cases} disagreements. Dashed: what chance alone gives.</p>
      {track(model, data.modelRight)}
      {track(rating, data.ratingRight)}
    </div>
  )
}

/** Rank agreement each month, −1 to +1, the chance band dashed, the average in the accent. */
export function Agreement({ data }: { data: NonNullable<RatingsComparison['agreement']> }) {
  // Drawn for its width: the series compresses on a phone, never a sideways scroll.
  return (
    <>
      <figure className="min-w-0 max-md:hidden" {...boardElement('ratings.agreement')}><AgreementLine data={data} W={780} H={210} /></figure>
      <figure className="min-w-0 md:hidden" {...boardElement('ratings.agreement')}><AgreementLine data={data} W={340} H={220} /></figure>
    </>
  )
}

function AgreementLine({ data, W, H }: { data: NonNullable<RatingsComparison['agreement']>; W: number; H: number }) {
  const L = 40
  const R = 10
  const T = 16
  const B = 26
  const n = data.months.length
  const x = (i: number) => L + (i / Math.max(1, n - 1)) * (W - L - R)
  const y = (v: number) => T + ((1 - v) / 2) * (H - T - B)
  const stored = data.months.findIndex((m) => m.month >= data.storedFrom)
  const path = (from: number, to: number) => data.months.slice(from, to + 1).map((m, k) => `${k ? 'L' : 'M'}${x(from + k).toFixed(1)} ${y(m.value).toFixed(1)}`).join(' ')
  const years = data.months.map((m, i) => ({ m, i })).filter(({ m }) => m.month.endsWith('-01-01'))
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`Monthly rank agreement, average ${data.average.toFixed(2)}`}>
        {[1, 0.5, 0, -0.5, -1].map((v) => (
          <g key={v}>
            <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="var(--line)" strokeWidth={v === 0 ? 1 : 0.5} />
            <text x={L - 6} y={y(v) + 4} textAnchor="end" className="fill-[var(--text-muted)] font-mono text-[12px]">{v > 0 ? `+${v}` : v < 0 ? `−${Math.abs(v)}` : '0'}</text>
          </g>
        ))}
        {[data.chanceBand, -data.chanceBand].map((v) => <line key={v} x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="var(--text-small)" strokeDasharray="3 3" />)}
        <text x={L + 6} y={y(data.chanceBand) - 5} className="fill-[var(--text-muted)] text-[12px]">Chance range</text>
        <line x1={L} x2={W - R} y1={y(data.average)} y2={y(data.average)} stroke="var(--accent)" strokeWidth={1.5} />
        <text x={L + 6} y={y(-data.chanceBand) + 15} className="fill-[var(--accent)] text-[12px]">{`Average ${data.average >= 0 ? '+' : '−'}${Math.abs(data.average).toFixed(2)}`}</text>
        {stored > 0 ? <path d={path(0, stored)} fill="none" stroke="var(--text)" strokeWidth={1.5} strokeDasharray="4 3" /> : null}
        <path d={path(Math.max(0, stored), n - 1)} fill="none" stroke="var(--text)" strokeWidth={2} />
        {stored > 0 ? (
          <g>
            <line x1={x(stored)} x2={x(stored)} y1={T} y2={H - B} stroke="var(--text-small)" />
            <text x={x(stored) - 4} y={T + 8} textAnchor="end" className="fill-[var(--text-muted)] text-[12px]">{`Stored daily from ${formatMonth(data.storedFrom)}`}</text>
          </g>
        ) : null}
        {data.months.map((m, i) => (
          <circle key={m.month} cx={x(i)} cy={y(m.value)} r={2.5} fill="var(--text)">
            <title>{`${formatMonth(m.month)}: ${m.value >= 0 ? '+' : '−'}${Math.abs(m.value).toFixed(2)}`}</title>
          </circle>
        ))}
        {years.map(({ m, i }) => <text key={m.month} x={x(i)} y={H - 6} className="fill-[var(--text-muted)] font-mono text-[12px]">{formatYearTick(m.month)}</text>)}
      </svg>
  )
}

/** Learn the weights: each part's fixed weight (ink) and the weight fitted to returns (accent ring), 0–50%. */
export function Learned({ rows }: { rows: NonNullable<RatingsComparison['learned']> }) {
  const at = (v: number) => `${Math.min(100, (v / 50) * 100)}%`
  return (
    <div {...boardElement('ratings.learned')}>
      <p className="flex items-center gap-4 text-caption text-content-muted">
        <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-[var(--text)]" />Ours</span>
        <span className="inline-flex items-center gap-1.5"><span aria-hidden="true" className="h-2.5 w-2.5 rounded-full border-2 border-[var(--accent)]" />Learned from returns</span>
      </p>
      <ul className="mt-3 border-t border-[var(--line)]">
        {rows.map((r) => (
          <li key={r.part} className="border-b border-[var(--line)] py-3" data-learned={r.part}>
            <div className="flex justify-between text-[14px]"><span className="text-content-primary">{r.part}</span><span className="font-mono text-[12px] text-content-secondary">{r.ours}% → {r.learned}%</span></div>
            <div className="relative mt-2.5 h-3" role="img" aria-label={`${r.part}: ours ${r.ours}%, learned ${r.learned}%`}>
              <span className="absolute left-0 right-0 top-1/2 h-px bg-[var(--line)]" />
              <span className="absolute top-1/2 h-px bg-[var(--text-small)]" style={{ left: at(Math.min(r.ours, r.learned)), width: `${(Math.abs(r.ours - r.learned) / 50) * 100}%` }} />
              <span className="absolute top-[1px] h-2.5 w-2.5 -translate-x-1/2 rounded-full bg-[var(--text)]" style={{ left: at(r.ours) }} />
              <span className="absolute top-[1px] h-2.5 w-2.5 -translate-x-1/2 rounded-full border-2 border-[var(--accent)]" style={{ left: at(r.learned) }} />
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-1.5 flex justify-between font-mono text-[12px] text-content-muted"><span>0%</span><span>25%</span><span>50%</span></p>
    </div>
  )
}

export { EYEBROW }
