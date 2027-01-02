import Link from 'next/link'
import { Check } from 'lucide-react'
import ChoiceLink from '@/components/ui/ChoiceLink'
import FamilyMark from '@/components/model-lab/frame/FamilyMark'
import { MeasureValue, RunStrip } from '@/components/model-lab/home/RunStrip'
import { BeingBuiltCell, BeingBuiltHead } from '@/components/ui/BeingBuilt'
import { familyColor, heldHue, screenHues } from '@/lib/model-lab/frame'
import { TableBase, TableShell } from '@/components/ui/DataTable'
import MissingValue from '@/components/ui/MissingValue'
import { boardElement } from '@/lib/model-lab/board-elements'
import { formatDay } from '@/lib/format-date'
import { MISSING_REASON } from '@/lib/missing-value'
import { labHref } from '@/lib/model-lab/ia'
import { NOT_SERVED, type RunIndexItem } from '@/lib/model-lab/run-index'
import { modelShort, runValue, tickLabel, position, type Measure } from '@/lib/model-lab/run-strip'
import { STATUS_WORD, comparable, missingReason, opens, runMissing, runName, type ThesisRuns } from '@/lib/model-lab/runs-view'
import { cn } from '@/lib/utils'
import { phoneFoldAttr } from '@/lib/model-lab/phone-fold'
import { PickBox } from './ComparePick'

/**
 * What the table knows about a thesis besides its runs: its family's mark, its stocks, where
 * "Show all" leads, how many runs and keeps it has (null when not known from the read), and
 * the pair its "Compare" opens.
 */
export type ThesisFacts = Readonly<{
  family: string
  stocks: string | null
  onlyHref: string | null
  /** The address that `onlyHref` was made from. */
  from?: string
  /** Runs and kept runs of the thesis, when the read holds all of them; null: only what this page holds is known. */
  total?: Readonly<{ runs: number; kept: number }> | null
  /** The thesis's newest two finished single runs, compared. */
  compareHref?: string | null
}>

// 4 px each side on a phone: with the day of another year ("Dec 30, 2026") a row still ends, Open included, inside 390 px.
const CELL = 'px-1 py-0.5 sm:px-3'
const NUMBER = `${CELL} text-right font-mono text-[13px] tabular-nums`
const WIDE = 'hidden md:table-cell'

/** "10 trading days"; several: "5–20 trading days". */
function horizonWords(horizons: readonly number[]): string {
  const lo = Math.min(...horizons)
  const hi = Math.max(...horizons)
  const days = (n: number) => (n === 1 ? 'trading day' : 'trading days')
  return lo === hi ? `${lo} ${days(lo)}` : `${lo}–${hi} ${days(hi)}`
}

/** A BE-38 field: its words, the dashed mark with its reason, or "Being built" where an older platform does not send it. */
function Compared({ item, field, subject, element }: { item: RunIndexItem; field: 'models' | 'horizons'; subject: string; element: string }) {
  const value = item[field]
  if (value === null) {
    const code = item.unavailable[field]
    if (code === NOT_SERVED) return <BeingBuiltCell subject={subject} element={element} className="h-5" />
    const why = missingReason(code)
    return <span {...boardElement(element)}><MissingValue reason={why.word} detail={why.detail ?? undefined} subject={subject} /></span>
  }
  const words = field === 'models' ? (value as readonly string[]).map(modelShort) : null
  return (
    <span className="whitespace-nowrap" {...boardElement(element)}>
      {words ? `${words[0]}${words.length > 1 ? ` +${words.length - 1}` : ''}` : horizonWords(value as readonly number[])}
    </span>
  )
}

/** The run's place on the job's axis and its number in the job's measure; null as the dashed mark with its reason, never at 0. */
function Points({ item, measure, color }: { item: RunIndexItem; measure: Measure; color: string }) {
  const { value, reason } = runValue(item, measure)
  if (value === null && reason === NOT_SERVED) return <BeingBuiltCell subject={measure.title} element="runs.strip" className="h-5 w-full" />
  return (
    <RunStrip
      marks={value === null ? [] : [{ testId: item.testId, at: item.at, value, latest: true, kept: false }]}
      measure={measure}
      color={color}
      name={`${runName(item)}${formatDay(item.at) ? `, ${formatDay(item.at)}` : ''}`}
      element="runs.strip"
      className="h-5 [&_[data-mark]]:top-3 [&_svg]:top-0"
    />
  )
}

function Value({ item, measure }: { item: RunIndexItem; measure: Measure }) {
  const { value, reason } = runValue(item, measure)
  if (value === null) {
    if (reason === NOT_SERVED) return <BeingBuiltCell subject={measure.title} className="h-5 w-16" />
    const why = runMissing(item, reason)
    return <MissingValue variant="label" tip={item.status === 'failed'} reason={why.word} detail={why.detail ?? undefined} subject={measure.title} />
  }
  return <MeasureValue value={value} kind={measure.kind} />
}

function RunRow({ item, pick, measure, color, folded = false, scaled = true }: { item: RunIndexItem; pick: boolean; measure: Measure; color: string; folded?: boolean; scaled?: boolean }) {
  const day = formatDay(item.at)
  const name = runName(item)
  const label = `${name}${day ? `, ${day}` : ''}`
  return (
    <tr className="border-t border-[var(--line-soft,var(--line))] hover:bg-[var(--surface-soft)]" data-run-row={item.testId} {...phoneFoldAttr(folded)}>
      {pick ? <td className="w-9 py-0.5 pl-2 sm:pl-3">{comparable(item) ? <PickBox id={item.testId} label={label} /> : null}</td> : null}
      <td className={`whitespace-nowrap ${CELL} font-mono text-[13px] text-content-primary`}>
        {day ? <time dateTime={item.at}>{day}</time> : <MissingValue reason={MISSING_REASON.notKnown} subject="Date" />}
      </td>
      <td className={`${CELL} text-body-sm text-content-primary`}>
        <span className="whitespace-nowrap">{item.variants > 1 ? `Set of ${item.variants}` : 'Single'}</span>
        {item.status !== 'completed' ? <span className="block text-caption text-content-muted">{STATUS_WORD[item.status]}</span> : null}
      </td>
      <td className={cn(CELL, 'text-body-sm text-content-primary', WIDE)}><Compared item={item} field="models" subject="Model" element="runs.model" /></td>
      <td className={cn(CELL, 'font-mono text-[13px] text-content-primary', WIDE)}><Compared item={item} field="horizons" subject="Horizon" element="runs.horizon" /></td>
      <td className={cn(CELL, 'w-36 min-w-36', WIDE)}>{scaled ? <Points item={item} measure={measure} color={color} /> : null}</td>
      <td className={cn(CELL, 'text-left font-mono text-[13px] tabular-nums')} data-run-value=""><Value item={item} measure={measure} /></td>
      <td className={cn(NUMBER, WIDE)}>{item.cost === null ? <MissingValue reason={MISSING_REASON.notRecorded} subject="Coins" /> : item.cost.toFixed(2)}</td>
      <td className={`${CELL} text-center`}>{item.kept ? <Check role="img" aria-label="Kept" className="mx-auto h-4 w-4 text-content-primary" strokeWidth={2} /> : <span className="sr-only">Not kept</span>}</td>
      <td className={`${CELL} text-right`}>
        {opens(item) ? (
          <Link href={labHref.run(item.testId)} className="inline-flex min-h-6 items-center align-middle text-label-sm text-content-primary underline underline-offset-2" aria-label={`Open ${name.toLowerCase()}${day ? ` of ${day}` : ''}`}>
            Open
          </Link>
        ) : null}
      </td>
    </tr>
  )
}

/** The strip column's head: the scale's ends and 0 at their places. */
function AxisHead({ measure }: { measure: Measure }) {
  return (
    <span role="img" aria-label={`Scale ${tickLabel(measure.min, measure.kind)} to ${tickLabel(measure.max, measure.kind)}`} className="relative block h-5 w-full" {...boardElement('runs.axis')}>
      {[measure.min, 0, measure.max].map((t) => (
        <span key={t} aria-hidden="true" className="absolute top-0 flex -translate-x-1/2 flex-col items-center" style={{ left: `${position(t, measure) * 100}%` }}>
          <span className={cn('font-mono text-[12px] leading-none', t === 0 ? 'text-content-primary' : 'text-content-muted')}>{tickLabel(t, measure.kind)}</span>
          <span className="mt-0.5 block h-1.5 w-px bg-[var(--line-strong)]" />
        </span>
      ))}
    </span>
  )
}

/**
 * One job's runs on one page (round-3 Runs board), on the DataTable shell, grouped by thesis or
 * in one list. Each group heads with its thesis's family mark, its name, its stocks, its counts,
 * "Show all" and "Compare". Each row: date, run, model, horizon, its place on the job's axis and
 * its number in the job's measure, coins, kept and Open. Sorted by date as served, never by a result.
 */
export default function RunsTable({
  groups,
  facts,
  caption,
  measure,
  pick = true,
  phoneOpen,
  phoneHeads = true,
  grouped = true,
  scaled = true,
}: {
  groups: readonly ThesisRuns[]
  facts: ReadonlyMap<string, ThesisFacts>
  caption: string
  /** The job's measure and the page's scale (`measureFor`). */
  measure: Measure
  /** Boxes to pick two runs to compare. */
  pick?: boolean
  /** On a phone, the rows past this many are marked to fold (inside a `PhoneMoreList`); none by default. */
  phoneOpen?: number
  /** Hide the group heads on a phone, where the page itself is the one group (a thesis's own runs). */
  phoneHeads?: boolean
  /** Group by thesis (the board's default); false: one list, newest first, each row naming its thesis's mark. */
  grouped?: boolean
  /** False: the runs' benchmarks are not known, so none is placed on a scale with another; their numbers stay (ENG-967). */
  scaled?: boolean
}) {
  const columns = (pick ? 1 : 0) + 9
  // At most three family hues on the screen (FV-35): the first three groups' families, top down.
  const held = screenHues(groups.map((group) => facts.get(group.thesisId)?.family))
  const colorOf = (thesisId: string) => {
    const family = facts.get(thesisId)?.family
    return heldHue(family, held) ? familyColor(family) : 'var(--text-small)'
  }
  // Rows counted top down across the groups, for the phone fold.
  const before = groups.map((_, g) => groups.slice(0, g).reduce((n, x) => n + x.runs.length, 0))
  const flat = grouped ? null : groups.flatMap((g) => g.runs).sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0))
  return (
    <TableShell>
      <TableBase className="min-w-[22rem]">
        <caption className="sr-only">{caption}</caption>
        <thead className="text-caption text-content-secondary">
          <tr className="border-b border-[var(--line-strong)]">
            {pick ? <th scope="col" className="w-9 py-2 pl-2 sm:pl-3"><span className="sr-only">Pick</span></th> : null}
            <th scope="col" className="px-1 sm:px-3 py-2 text-left font-normal">Date</th>
            <th scope="col" className="px-1 sm:px-3 py-2 text-left font-normal">Run</th>
            <th scope="col" className={cn('px-1 sm:px-3 py-2 text-left font-normal', WIDE)}>
              {groups.some((g) => g.runs.some((r) => r.unavailable.models === NOT_SERVED)) ? <BeingBuiltHead element="runs.model-head">Model</BeingBuiltHead> : 'Model'}
            </th>
            <th scope="col" className={cn('px-1 sm:px-3 py-2 text-left font-normal', WIDE)}>Horizon</th>
            <th scope="col" className={cn('px-3 py-1 font-normal', WIDE)}>{scaled ? <AxisHead measure={measure} /> : <span className="sr-only">No scale</span>}</th>
            <th scope="col" className="whitespace-nowrap px-1 sm:px-3 py-2 text-left font-normal" {...boardElement('runs.measure')}>
              {/* A phone has no room for the measure's whole name: its first word, the whole name for assistive technology. */}
              <span className="sm:hidden" aria-hidden="true">{measure.kind === 'points' ? 'Points' : 'Return'}</span>
              <span className="max-sm:sr-only">{measure.title}</span>
            </th>
            <th scope="col" className={cn('px-1 sm:px-3 py-2 text-right font-normal', WIDE)}>Coins</th>
            <th scope="col" className="px-1 sm:px-3 py-2 text-center font-normal">Kept</th>
            <th scope="col" className="px-1 sm:px-3 py-2"><span className="sr-only">Open</span></th>
          </tr>
        </thead>
        {flat ? (
          <tbody data-thesis-group="all">
            {flat.map((item, i) => <RunRow key={item.testId} item={item} pick={pick} measure={measure} color={colorOf(item.thesisId)} folded={phoneOpen !== undefined && i >= phoneOpen} scaled={scaled} />)}
          </tbody>
        ) : (
          groups.map((group, g) => {
            const fact = facts.get(group.thesisId)
            const here = group.runs.filter((r) => r.kept).length
            const total = fact?.total ?? null
            return (
              <tbody key={group.thesisId} data-thesis-group={group.thesisId}>
                <tr className={cn('border-t border-[var(--line-strong)]', !phoneHeads && 'max-md:hidden')}>
                  <th scope="rowgroup" colSpan={columns} className="px-3 pb-0 pt-0.5 text-left font-normal sm:pt-1.5" {...boardElement('runs.group-head')}>
                    {/* One line on a phone (FV-35 length): the title truncates, counts and the links keep their width. A title asks for no width of the table, which ends where its frame does. */}
                    <span className="flex flex-nowrap max-sm:[contain:inline-size] items-center gap-x-3 gap-y-1 sm:flex-wrap">
                      <Link href={labHref.thesis(group.thesisId)} title={group.title} className="min-w-0 max-w-full overflow-hidden text-[15px] font-medium text-content-primary underline-offset-2 hover:underline">
                        <FamilyMark family={fact?.family ?? 'Other'} held={held} className="max-w-full">{group.title}</FamilyMark>
                      </Link>
                      {fact?.stocks ? <span className="hidden rounded-[4px] border border-[var(--line)] bg-[var(--surface)] px-1.5 py-px font-mono text-xs text-content-secondary sm:inline">{fact.stocks}</span> : null}
                      <span className="shrink-0 whitespace-nowrap font-mono text-[12px] text-content-muted" data-thesis-counts={total ? 'all' : 'page'}>
                        {total ? `${total.runs} ${total.runs === 1 ? 'run' : 'runs'} · ${total.kept} kept` : `${group.runs.length} here · ${here} kept`}
                      </span>
                      <span className="ml-auto flex shrink-0 items-center gap-4">
                        {fact?.onlyHref ? (
                          <ChoiceLink chooses="thesis" from={fact.from} href={fact.onlyHref} aria-label={`Show all runs of ${group.title}`} className="inline-flex min-h-6 items-center whitespace-nowrap text-label-sm text-content-primary underline underline-offset-2" data-show-all="">
                            Show all{total ? ` ${total.runs}` : ''}
                          </ChoiceLink>
                        ) : null}
                        {fact?.compareHref ? (
                          <Link href={fact.compareHref} aria-label={`Compare the latest two runs of ${group.title}`} className="hidden min-h-6 items-center whitespace-nowrap text-label-sm text-content-primary underline underline-offset-2 sm:inline-flex" data-thesis-compare="">
                            Compare
                          </Link>
                        ) : null}
                      </span>
                    </span>
                  </th>
                </tr>
                {group.runs.map((item, i) => <RunRow key={item.testId} item={item} pick={pick} measure={measure} color={colorOf(group.thesisId)} folded={phoneOpen !== undefined && before[g] + i >= phoneOpen} scaled={scaled} />)}
              </tbody>
            )
          })
        )}
      </TableBase>
    </TableShell>
  )
}
