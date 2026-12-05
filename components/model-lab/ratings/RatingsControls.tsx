'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import SegmentedControl from '@/components/ui/SegmentedControl'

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
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  return (
    <SegmentedControl
      options={options}
      optionDetails={Object.fromEntries(options.map((o) => [o, { label: labels[o] ?? o, title: titles?.[o] }])) as Partial<Record<T, { label: string; title?: string }>>}
      value={value}
      onChange={(next) => {
        const query = new URLSearchParams(params.toString())
        query.set(param, next)
        router.replace(`${pathname}?${query.toString()}`, { scroll: false })
      }}
      ariaLabel={ariaLabel}
      analyticsId={`model-lab-ratings-${param}`}
    />
  )
}
