import { BeingBuiltCell } from '@/components/ui/BeingBuilt'
import MissingValue from '@/components/ui/MissingValue'
import { formatFullDay } from '@/lib/format-date'
import { boardElement } from '@/lib/model-lab/board-elements'
import type { DatasetStamp } from '@/lib/model-lab/dataset'
import { reasonText, reasonWord } from '@/lib/model-lab/results'
import { cn } from '@/lib/utils'

/**
 * "Prices to Nov 11, 2026": the day the research data a new run would use ends (finance-backend
 * #207, the capabilities' `dataset.cutoff`), as plain caption text in the board element's slot.
 * A dataset served without a cutoff, or served as null with its reason, names the reason in the
 * dashed mark; a platform that sends neither keeps the element in place as Being built. The Lab
 * home's stamp and the Runs page's are this one; the composer's draws it in its pill (ENG-827).
 */
export default function PricesStamp({ stamp, element, width, height, className }: { stamp: DatasetStamp; element: string; width: number; height: number; className?: string }) {
  if (stamp.state === 'not-served') return <BeingBuiltCell subject="Prices to" width={width} height={height} element={element} className={className} />
  const cutoff = stamp.state === 'served' ? stamp.dataset.cutoff : null
  const reason = stamp.state === 'served' ? (stamp.dataset.unavailable.cutoff ?? 'not_recorded') : (stamp.reason ?? undefined)
  return (
    <span
      className={cn('inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-caption text-content-secondary', className)}
      style={{ minWidth: `${width}px`, height: `${height}px` }}
      data-prices-to={cutoff ?? 'missing'}
      {...boardElement(element)}
    >
      Prices to
      {cutoff ? (
        <time dateTime={cutoff} className="font-mono text-content-primary">{formatFullDay(cutoff)}</time>
      ) : (
        <MissingValue variant="mark" reason={reasonWord(reason)} detail={reasonText(reason)} subject="Prices to" />
      )}
    </span>
  )
}
