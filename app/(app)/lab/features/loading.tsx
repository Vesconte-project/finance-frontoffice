import Skeleton from '@/components/ui/Skeleton'

/** The Feature Lab's own shape while the catalogue loads: title, tabs, family cards, then two columns of rows. */
export default function FeatureLabLoading() {
  return (
    <div className="space-y-6" aria-busy="true" data-feature-lab-loading="">
      <span className="sr-only" role="status">Loading Feature Lab</span>
      <Skeleton className="h-12 w-48" />
      <Skeleton className="h-10 w-56" />
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-7">
        {Array.from({ length: 7 }, (_, i) => <Skeleton key={i} className="h-24 rounded-md" />)}
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        <Skeleton className="h-[320px] rounded-md" />
        <Skeleton className="h-[320px] rounded-md" />
      </div>
    </div>
  )
}
