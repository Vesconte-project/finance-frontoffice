import Link from 'next/link'
import { Check } from 'lucide-react'
import FamilyMark from '@/components/model-lab/frame/FamilyMark'
import { screenHues } from '@/lib/model-lab/frame'
import { TableBase, TableShell } from '@/components/ui/DataTable'
import MissingValue from '@/components/ui/MissingValue'
import { formatDay } from '@/lib/format-date'
import { MISSING_REASON } from '@/lib/missing-value'
import { labHref } from '@/lib/model-lab/ia'
import type { RunIndexItem } from '@/lib/model-lab/run-index'
import { STATUS_WORD, comparable, missingReason, opens, percent, runName, universeWords, type ThesisRuns } from '@/lib/model-lab/runs-view'
import { cn } from '@/lib/utils'
import { phoneFoldAttr } from '@/lib/model-lab/phone-fold'
import { PickBox } from './ComparePick'

/** What the table knows about a thesis besides its runs: its family's mark, its stocks, and where "This thesis" leads. */
export type ThesisFacts = Readonly<{ family: string; stocks: string | null; onlyHref: string | null }>

const NUMBER = 'px-3 py-0.5 sm:py-1 text-right font-mono text-[13px] tabular-nums'
const WIDE = 'hidden md:table-cell'

/** A served percent, or the dashed mark with the served reason. Only the return is signed in gain or loss ink. */
function Num({ item, field, subject, signedInk = false }: { item: RunIndexItem; field: 'returnAfterCosts' | 'benchmarkReturn' | 'worstFall'; subject: string; signedInk?: boolean }) {
  const value = item.numbers[field]
  if (value === null) {
    const why = missingReason(item.numbers.unavailable[field])
    return <MissingValue reason={why.word} detail={why.detail} subject={subject} />
  }
  return <span className={signedInk ? (value > 0 ? 'text-[var(--up-ink,var(--up))]' : value < 0 ? 'text-[var(--down)]' : undefined) : 'text-content-primary'}>{percent(value)}</span>
}

function RunRow({ item, pick, folded = false }: { item: RunIndexItem; pick: boolean; folded?: boolean }) {
  const day = formatDay(item.at)
  const name = runName(item)
  const label = `${name}${day ? `, ${day}` : ''}`
  return (
    <tr className="border-t border-[var(--line-soft,var(--line))] hover:bg-[var(--surface-soft)]" data-run-row={item.testId} {...phoneFoldAttr(folded)}>
      {pick ? <td className="w-9 py-0.5 pl-3">{comparable(item) ? <PickBox id={item.testId} label={label} /> : null}</td> : null}
      <td className="whitespace-nowrap px-3 py-0.5 sm:py-1 font-mono text-[13px] text-content-primary">
        {day ? <time dateTime={item.at}>{day}</time> : <MissingValue reason={MISSING_REASON.notKnown} subject="Date" />}
      </td>
      <td className="px-3 py-0.5 sm:py-1 text-body-sm text-content-primary">
        <span className="whitespace-nowrap">{item.variants > 1 ? `Set of ${item.variants}` : 'Single'}</span>
        {item.status !== 'completed' ? <span className="block text-caption text-content-muted">{STATUS_WORD[item.status]}</span> : null}
      </td>
      <td className={`whitespace-nowrap px-3 py-0.5 sm:py-1 text-caption text-content-secondary ${WIDE}`}>{universeWords(item.universe) ?? <MissingValue reason={MISSING_REASON.notRecorded} subject="Stocks" />}</td>
      <td className={NUMBER}><Num item={item} field="returnAfterCosts" subject="Return after costs" signedInk /></td>
      <td className={cn(NUMBER, WIDE)}><Num item={item} field="benchmarkReturn" subject="Benchmark" /></td>
      <td className={cn(NUMBER, WIDE)}><Num item={item} field="worstFall" subject="Worst fall" /></td>
      <td className={cn(NUMBER, WIDE)}>{item.cost === null ? <MissingValue reason={MISSING_REASON.notRecorded} subject="Coins" /> : item.cost.toFixed(2)}</td>
      <td className="px-3 py-0.5 sm:py-1 text-center">{item.kept ? <Check role="img" aria-label="Kept" className="mx-auto h-4 w-4 text-content-primary" strokeWidth={2} /> : <span className="sr-only">Not kept</span>}</td>
      <td className="px-3 py-0.5 sm:py-1 text-right">
        {opens(item) ? (
          <Link href={labHref.run(item.testId)} className="inline-flex min-h-6 items-center align-middle text-label-sm text-[var(--color-accent)] underline underline-offset-2" aria-label={`Open ${name.toLowerCase()}${day ? ` of ${day}` : ''}`}>
            Open
          </Link>
        ) : null}
      </td>
    </tr>
  )
}

/**
 * One job's runs on one page, grouped by thesis (round-3 Runs board), on the DataTable
 * shell. Each group heads with its thesis's family mark, its name and its stocks; each
 * row reads the served numbers, a null one as the dashed mark with its reason. Sorted by
 * date as served, never by a result.
 */
export default function RunsTable({
  groups,
  facts,
  caption,
  measure,
  pick = true,
  phoneOpen,
  phoneHeads = true,
}: {
  groups: readonly ThesisRuns[]
  facts: ReadonlyMap<string, ThesisFacts>
  caption: string
  /** The job's measure, named once over the return column. */
  measure: string
  /** Boxes to pick two runs to compare. */
  pick?: boolean
  /** On a phone, the rows past this many are marked to fold (inside a `PhoneMoreList`); none by default. */
  phoneOpen?: number
  /** Hide the group heads on a phone, where the page itself is the one group (a thesis's own runs). */
  phoneHeads?: boolean
}) {
  const columns = (pick ? 1 : 0) + 9
  // At most three family hues on the screen (FV-35): the first three groups' families, top down.
  const held = screenHues(groups.map((group) => facts.get(group.thesisId)?.family))
  // Rows counted top down across the groups, for the phone fold.
  const before = groups.map((_, g) => groups.slice(0, g).reduce((n, x) => n + x.runs.length, 0))
  return (
    <TableShell>
      <TableBase className="min-w-[22rem]">
        <caption className="sr-only">{caption}</caption>
        <thead className="text-caption text-content-muted">
          <tr>
            {pick ? <th scope="col" className="w-9 py-2 pl-3"><span className="sr-only">Pick</span></th> : null}
            <th scope="col" className="px-3 py-2 text-left font-normal">Date</th>
            <th scope="col" className="px-3 py-2 text-left font-normal">Run</th>
            <th scope="col" className={cn('px-3 py-2 text-left font-normal', WIDE)}>Stocks</th>
            <th scope="col" className="whitespace-nowrap px-3 py-2 text-right font-normal">{measure}</th>
            <th scope="col" className={cn('px-3 py-2 text-right font-normal', WIDE)}>Benchmark</th>
            <th scope="col" className={cn('px-3 py-2 text-right font-normal', WIDE)}>Worst fall</th>
            <th scope="col" className={cn('px-3 py-2 text-right font-normal', WIDE)}>Coins</th>
            <th scope="col" className="px-3 py-2 text-center font-normal">Kept</th>
            <th scope="col" className="px-3 py-2"><span className="sr-only">Open</span></th>
          </tr>
        </thead>
        {groups.map((group, g) => {
          const fact = facts.get(group.thesisId)
          const kept = group.runs.filter((r) => r.kept).length
          return (
            <tbody key={group.thesisId} data-thesis-group={group.thesisId}>
              <tr className={cn('border-t border-[var(--line-strong)]', !phoneHeads && 'max-md:hidden')}>
                <th scope="rowgroup" colSpan={columns} className="px-3 pb-0.5 pt-1 text-left font-normal sm:pt-1.5">
                  {/* One line on a phone (FV-35 length): the title truncates, counts and the link keep their width. */}
                  <span className="flex flex-nowrap items-center gap-x-3 gap-y-1 sm:flex-wrap">
                    <Link href={labHref.thesis(group.thesisId)} title={group.title} className="min-w-0 max-w-full overflow-hidden text-body-sm font-medium text-content-primary underline-offset-2 hover:underline">
                      <FamilyMark family={fact?.family ?? 'Other'} held={held} className="max-w-full">{group.title}</FamilyMark>
                    </Link>
                    {fact?.stocks ? <span className="hidden rounded-[3px] sm:inline border border-[var(--line)] px-1.5 py-px font-mono text-xs text-content-secondary">{fact.stocks}</span> : null}
                    <span className="shrink-0 whitespace-nowrap font-mono text-[12px] text-content-muted">
                      {group.runs.length} here · {kept} kept
                    </span>
                    {fact?.onlyHref ? (
                      // Reachable on a phone too (review C11), with a shorter word so the group head keeps one line.
                      <Link href={fact.onlyHref} aria-label="This thesis’s runs" className="ml-auto inline-flex min-h-6 shrink-0 items-center whitespace-nowrap text-label-sm text-content-secondary underline underline-offset-2">
                        <span className="sm:hidden">Only these</span>
                        <span className="hidden sm:inline">This thesis’s runs</span>
                      </Link>
                    ) : null}
                  </span>
                </th>
              </tr>
              {group.runs.map((item, i) => <RunRow key={item.testId} item={item} pick={pick} folded={phoneOpen !== undefined && before[g] + i >= phoneOpen} />)}
            </tbody>
          )
        })}
      </TableBase>
    </TableShell>
  )
}
