'use client'

import { Suspense, type ReactNode } from 'react'
import { useReaderCurrency } from '@/hooks/useViewValue'

function Chosen({ own, panels }: { own: string; panels: Readonly<Record<string, ReactNode>> }) {
  return <>{panels[useReaderCurrency(own, Object.keys(panels))]}</>
}

/**
 * A block worked out in each currency the page offers; the band's choice shows one.
 *
 * Usage: `<ByCurrency own="USD" panels={{ USD: <Columns …/>, EUR: <Columns …/> }} />`
 */
export default function ByCurrency(props: { own: string; panels: Readonly<Record<string, ReactNode>> }) {
  return <Suspense fallback={props.panels[props.own]}><Chosen {...props} /></Suspense>
}
