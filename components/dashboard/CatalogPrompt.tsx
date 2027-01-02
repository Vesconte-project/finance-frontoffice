import type { ReactNode } from 'react'
import PromptPanel from '@/components/ui/PromptPanel'
import { stateCopy, type StateId } from '@/lib/state-copy'

/**
 * A catalog state on the personal pages, drawn by PromptPanel. The words come
 * from `lib/state-copy.ts`; the caller brings only the actions (links, retry),
 * built from the same entry's `primary` and `secondary`. `described` is false where the
 * entry's description does not hold.
 */
export default function CatalogPrompt({ id, actions, described = true }: { id: StateId; actions: ReactNode; described?: boolean }) {
  const copy = stateCopy(id)
  return (
    <PromptPanel
      surface={copy.surface}
      status={copy.status}
      statusLabel={copy.statusLabel}
      section={copy.section}
      title={copy.title}
      description={described ? copy.description : undefined}
      note={copy.note}
      actions={actions}
    />
  )
}
