import Skeleton from '@/components/ui/Skeleton'

/** The run report's own shape while it loads: path, title, the thesis sentence, the tab row, the headline and the chart. */
export default function RunLoading() {
  return (
    <div className="space-y-6" aria-busy="true">
      <span className="sr-only" role="status">Loading run</span>
      <Skeleton className="h-4 w-64 max-w-full" />
      <Skeleton className="h-12 w-48" />
      <Skeleton className="h-[72px] w-full rounded-md" />
      <Skeleton className="h-12 w-72 max-w-full" />
      <Skeleton className="h-[148px] w-full rounded-md" />
      <Skeleton className="h-[340px] w-full rounded-md" />
    </div>
  )
}
