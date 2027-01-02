import Skeleton from '@/components/ui/Skeleton'

export default function ForecastsLoading() {
  return (
    <div className="space-y-5" aria-busy="true">
      <span className="sr-only" role="status">Loading forecasts</span>
      <Skeleton className="h-4 w-64 max-w-full" />
      <Skeleton className="h-9 w-80 max-w-full" />
      <Skeleton className="h-24 w-full rounded-md" />
      <Skeleton className="h-96 w-full rounded-md" />
    </div>
  )
}
