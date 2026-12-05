import Skeleton from '@/components/ui/Skeleton'

/** The Models page's shape while it loads: the title, then one group of rows. */
export default function ModelsLoading() {
  return (
    <div className="space-y-6" aria-busy="true" data-models-loading="">
      <Skeleton className="h-9 w-40" />
      <Skeleton className="h-6 w-56" />
      {Array.from({ length: 3 }, (_, i) => (
        <Skeleton key={i} className="h-16 w-full" />
      ))}
    </div>
  )
}
