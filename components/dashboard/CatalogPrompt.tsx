import type { ReactNode } from 'react'
import PromptPanel from '@/components/ui/PromptPanel'
import { stateCopy, type StateId } from '@/lib/state-copy'

/**
 * A catalog state on the personal pages, drawn by PromptPanel. The words come
 * from `lib/state-copy.ts`; the caller brings only the actions (links, retry),
 * built from the same entry's `primary` and `secondary`.
 */
export default function CatalogPrompt({ id, actions }: { id: StateId; actions: ReactNode }) {
  const copy = stateCopy(id)
  return (
    <PromptPanel
      surface={copy.surface}
      status={copy.status}
      statusLabel={copy.statusLabel}
      section={copy.section}
      title={copy.title}
      description={copy.description}
      note={copy.note}
      actions={actions}
    />
  )
}
