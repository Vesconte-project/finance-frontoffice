import Skeleton from '@/components/ui/Skeleton'

/** The composer's own shape while it loads: the sentence, then the step rail beside one step. */
export default function ComposerSkeleton() {
  return (
    <>
      <Skeleton className="h-[104px] w-full rounded-md" />
      <div className="grid gap-6 lg:grid-cols-[15rem_minmax(0,1fr)]">
        <div className="space-y-2">
          {Array.from({ length: 7 }, (_, index) => (
            <Skeleton key={index} className="h-11 w-full rounded-md" />
          ))}
        </div>
        <Skeleton className="h-[520px] w-full rounded-md" />
      </div>
    </>
  )
}
