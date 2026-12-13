'use client'

import { createContext, useContext, useEffect, useState } from 'react'
import type { ResolvedDataset } from '@/lib/model-lab/universes'

/*
 * The research dataset the composer's stocks were resolved against (finance-backend #207,
 * `resolved.dataset`), shared from the Stocks step with the "Prices to" stamp beside the page
 * title. Null until a resolution serves it: the stamp then reads the capabilities' dataset.
 */
const Ctx = createContext<Readonly<{ dataset: ResolvedDataset | null; setDataset: (d: ResolvedDataset | null) => void }> | null>(null)

export function ResolvedDatasetProvider({ children }: { children: React.ReactNode }) {
  const [dataset, setDataset] = useState<ResolvedDataset | null>(null)
  return <Ctx.Provider value={{ dataset, setDataset }}>{children}</Ctx.Provider>
}

export function useResolvedDataset(): ResolvedDataset | null {
  return useContext(Ctx)?.dataset ?? null
}

/** The composer hands the latest resolution's dataset up (null when there is none, or it is not served). */
export function useShareResolvedDataset(dataset: ResolvedDataset | null): void {
  const set = useContext(Ctx)?.setDataset
  useEffect(() => {
    set?.(dataset)
  }, [set, dataset])
}
