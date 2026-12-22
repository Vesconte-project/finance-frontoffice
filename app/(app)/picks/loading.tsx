import Skeleton from '@/components/ui/Skeleton'

/** The switch and a list of rows, where they are about to be. */
export default function PicksLoading() {
  return (
    <div className="mx-auto w-full max-w-[1400px] px-5 pt-3 md:px-6 md:pt-4" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading the ranking…</span>
      <Skeleton className="h-12 w-full max-w-[320px] rounded-full" />
      <div className="mt-6 flex flex-col gap-6">
        {Array.from({ length: 8 }, (_, index) => (
          <Skeleton key={index} className="h-12 w-full" />
        ))}
      </div>
    </div>
  )
}
