import ComposerSkeleton from '@/components/model-lab/composer/ComposerSkeleton'
import Skeleton from '@/components/ui/Skeleton'

/** The composer's own shape while its choices load, under its title. */
export default function NewThesisLoading() {
  return (
    <div className="space-y-6" aria-busy="true">
      <span className="sr-only" role="status">Loading new thesis</span>
      <Skeleton className="h-12 w-48" />
      <ComposerSkeleton />
    </div>
  )
}
