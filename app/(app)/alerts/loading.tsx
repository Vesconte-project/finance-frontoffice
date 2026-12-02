import Skeleton from '@/components/ui/Skeleton'

/** The inbox's own shape while it loads: title, the 30-day band, then rows beside the sources. */
export default function AlertsLoading() {
  return (
    <div className="space-y-6" aria-busy="true">
      <span className="sr-only" role="status">Loading alerts</span>
      <Skeleton className="h-12 w-40" />
      <Skeleton className="h-[132px] w-full rounded-md" />
      <div className="grid gap-x-8 gap-y-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-3">
          <Skeleton className="h-11 w-72 max-w-full" />
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="ml-[38px] h-[104px] rounded-md" />
          ))}
        </div>
        <div className="space-y-3">
          <Skeleton className="h-6 w-28" />
          <Skeleton className="h-[188px] w-full rounded-md" />
          <Skeleton className="h-[188px] w-full rounded-md" />
        </div>
      </div>
    </div>
  )
}
