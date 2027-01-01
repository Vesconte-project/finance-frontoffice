'use client'

import SegmentedControl from '@/components/ui/SegmentedControl'
import { useAskedParams } from '@/hooks/useAskedParams'

/** One page choice kept in the address (`?rating=`, `?model=`, `?window=`): the server draws the result. */
export default function ParamSwitch<T extends string>({
  param,
  options,
  labels,
  titles,
  value,
  ariaLabel,
}: {
  param: string
  options: readonly T[]
  labels: Readonly<Record<string, string>>
  titles?: Readonly<Record<string, string>>
  value: T
  ariaLabel: string
}) {
  const [chosen, ask] = useAskedParams(), asked = chosen(param)
  return (
    <SegmentedControl
      options={options}
      optionDetails={Object.fromEntries(options.map((o) => [o, { label: labels[o] ?? o, title: titles?.[o] }])) as Partial<Record<T, { label: string; title?: string }>>}
      value={options.find((one) => one === asked) ?? value}
      onChange={(next) => ask({ [param]: next })}
      ariaLabel={ariaLabel}
      analyticsId={`model-lab-ratings-${param}`}
    />
  )
}
