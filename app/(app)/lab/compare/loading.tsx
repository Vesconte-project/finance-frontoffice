import Skeleton from '@/components/ui/Skeleton'

export default function CompareLoading() {
  return (
    <div className="space-y-5" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading the comparison…</span>
      <Skeleton className="h-4 w-48" />
      <Skeleton className="h-10 w-72" />
      <div className="grid gap-3 md:grid-cols-2">
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-20 w-full" />
      </div>
      <Skeleton className="h-40 w-full" />
      <Skeleton className="h-32 w-full" />
    </div>
  )
}
