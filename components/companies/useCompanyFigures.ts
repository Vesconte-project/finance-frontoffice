import { useSyncExternalStore } from 'react'
import { LOADING, sharedFigures, type FiguresRead } from '@/lib/companies/shared-read'

const figures = sharedFigures()

/** Every company with its figures, asked for by the first page that needs them. */
export function useCompanyFigures(): { read: FiguresRead; retry: () => void } {
  const read = useSyncExternalStore(figures.subscribe, figures.current, () => LOADING)
  return { read, retry: figures.retry }
}
