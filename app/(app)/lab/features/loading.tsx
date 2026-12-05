import Skeleton from '@/components/ui/Skeleton'

/** The Feature Lab's own shape while it loads: title, tabs, the lens, the source tiles, the filters, then the table. */
export default function FeatureLabLoading() {
  return (
    <div className="space-y-4" aria-busy="true" data-feature-lab-loading="">
      <span className="sr-only" role="status">Loading Feature Lab</span>
      <Skeleton className="h-12 w-48" />
      <Skeleton className="h-10 w-56" />
      <Skeleton className="h-[93px] rounded-md" />
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-8">
        {Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-[169px] rounded-md" />)}
      </div>
      <Skeleton className="h-10 rounded-md" />
      <Skeleton className="h-[760px] rounded-md" />
    </div>
  )
}
