import Skeleton from '@/components/ui/Skeleton'

/** The page to ask while it loads: its title, the box and the questions to begin with. */
export default function AskLoading() {
  return (
    <div className="space-y-6" aria-busy="true">
      <span className="sr-only" role="status">Loading the page to ask</span>
      <Skeleton className="h-12 w-72" />
      <Skeleton className="h-16 w-full rounded-md" />
      <div className="grid gap-5 md:grid-cols-3">
        {Array.from({ length: 3 }, (_, index) => <Skeleton key={index} className="h-56 w-full rounded-md" />)}
      </div>
    </div>
  )
}
