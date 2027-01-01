'use client'

import SegmentedControl from '@/components/ui/SegmentedControl'
import { useAskedParams } from '@/hooks/useAskedParams'

/**
 * On a phone, a long Lab page shows one part at a time (FV-35: a phone page stays within
 * 1700 px). The choice lives in the address (`?part=`), so the server draws only that part
 * below the `md` width; from `md` up every part shows and this control is hidden.
 */
export default function PhoneParts<T extends string>({ parts, labels, value, ariaLabel }: { parts: readonly T[]; labels: Readonly<Record<T, string>>; value: T; ariaLabel: string }) {
  const [chosen, ask] = useAskedParams(), asked = chosen('part')
  return (
    <div className="md:hidden" data-phone-parts="">
      <SegmentedControl
        options={parts}
        optionDetails={Object.fromEntries(parts.map((p) => [p, { label: labels[p] }])) as Partial<Record<T, { label: string }>>}
        value={parts.find((one) => one === asked) ?? value}
        onChange={(next) => ask({ part: next })}
        ariaLabel={ariaLabel}
        analyticsId="model-lab-phone-part"
      />
    </div>
  )
}
