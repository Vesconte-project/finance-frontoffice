'use client'

import { useRef, useState } from 'react'
import { BringBack } from '@/components/model-lab/RemovalNotice'
import { GroupRows } from '@/components/model-lab/home/JobFold'
import type { DeletedRow, RemovalProblem } from '@/lib/model-lab/removals'
import { cn } from '@/lib/utils'

/** Rows drawn before "N more". */
const SHOWN = 2

/** What was deleted and can still come back, newest first. Drawn only when there is something in it. */
export default function RecentlyDeleted({ rows }: { rows: readonly DeletedRow[] }) {
  return <GroupRows rows={rows.map((row, rank) => ({ rank, node: <Row key={row.request} row={row} /> }))} shown={SHOWN} phoneShown={SHOWN} />
}

function Row({ row }: { row: DeletedRow }) {
  const [problem, setProblem] = useState<RemovalProblem | null>(null)
  const saidRef = useRef<HTMLParagraphElement>(null)
  const way = !row.waitsFor && problem?.state !== 'refused'

  function explain(why: RemovalProblem) {
    setProblem(why)
    // Its button goes, and the reader stays on the row. The list is not read again now: the row, and this answer with it, may not be in it.
    if (why.state === 'refused') saidRef.current?.focus()
  }

  return (
    <div className="space-y-1.5 py-3 [overflow-wrap:anywhere]" data-deleted={row.kind}>
      <div className="space-y-0.5">
        <p className="line-clamp-3 text-[15px] font-medium leading-snug text-content-primary">{row.name}</p>
        {row.of ? <p className="line-clamp-2 text-caption text-content-secondary">{row.of}</p> : null}
      </div>
      {/* A date never breaks in two: where the button does not fit beside it, the button goes under. */}
      <div className="flex flex-wrap items-end justify-between gap-x-3 gap-y-1.5">
        <p className="whitespace-nowrap text-caption text-content-muted"><span className="block">{row.deleted} </span><span className="block">{row.gone}</span></p>
        {way ? <BringBack way={row} onProblem={explain}>Bring back<span className="sr-only"> {row.of ? `${row.name} of ${row.of}` : row.name}</span></BringBack> : null}
      </div>
      {row.waitsFor ? <p className="text-caption text-content-primary">{row.waitsFor}</p> : null}
      <p ref={saidRef} role="status" tabIndex={-1} className={cn('text-caption text-content-primary focus:outline-none', !problem && 'sr-only')}>{problem?.text}</p>
    </div>
  )
}
