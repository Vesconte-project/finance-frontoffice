import { useEffect, useMemo, useRef, useState } from 'react'
import type { Box } from '@/components/companies/draw-cloud'
import { useBox } from '@/components/companies/useBox'
import type { Catalogue } from '@/lib/companies/catalogue'
import type { SizedCloud } from '@/lib/companies/cloud'
import type { Company, FigureKey } from '@/lib/companies/contract'

export type DrawnClouds = { box: Box; clouds: ReadonlyMap<FigureKey, SizedCloud> }

/** The longest the page is kept from answering, on a quick computer; four times that on a slow phone. */
const SLICE_MS = 5

/** Works a step at a time and lets the page answer in between. Returns what stops it. */
function inSlices<T>(work: Generator<void, T>, onDone: (result: T) => void): () => void {
  const slice = () => {
    const end = performance.now() + SLICE_MS
    let step = work.next()
    while (!step.done && performance.now() < end) step = work.next()
    if (step.done) onDone(step.value)
    else timer = window.setTimeout(slice)
  }
  let timer = window.setTimeout(slice)
  return () => window.clearTimeout(timer)
}

/** The clouds of all the figures at the size of the plot `plotRef` is given to, seated around the page's company. */
export function useClouds(catalogue: Catalogue | null, company: Company | null) {
  const plotRef = useRef<HTMLDivElement>(null)
  const box = useBox(plotRef)
  const source = useMemo(() => catalogue && (company ? catalogue.cloudsAround(company) : catalogue.clouds), [catalogue, company])
  const [drawn, setDrawn] = useState<(DrawnClouds & { source: typeof source }) | null>(null)
  useEffect(() => {
    if (!catalogue || !source || !box) return
    return inSlices(source.together(catalogue.keys, box.width, box.height), (clouds) => setDrawn({ source, box, clouds }))
  }, [box, catalogue, source])
  return { plotRef, drawn: drawn?.source === source ? drawn : null }
}
