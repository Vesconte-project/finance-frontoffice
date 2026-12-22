'use client'

import { Suspense, type ReactNode } from 'react'
import { useDisplayCurrencyParam } from '@/hooks/useDisplayCurrency'

/** The reader's currency when the page has figures in it, else the page's own. Needs a `Suspense` above. */
export function useReaderCurrency(own: string, known: readonly string[]): string {
  const asked = useDisplayCurrencyParam()
  return asked && known.includes(asked) ? asked : own
}

function Chosen({ own, panels }: { own: string; panels: Readonly<Record<string, ReactNode>> }) {
  return <>{panels[useReaderCurrency(own, Object.keys(panels))]}</>
}

/**
 * A block worked out in each currency the page offers; the band's choice shows one.
 *
 * Usage: `<ByCurrency own="USD" panels={{ USD: <StackedColumns …/>, EUR: <StackedColumns …/> }} />`
 */
export default function ByCurrency(props: { own: string; panels: Readonly<Record<string, ReactNode>> }) {
  return <Suspense fallback={props.panels[props.own]}><Chosen {...props} /></Suspense>
}
