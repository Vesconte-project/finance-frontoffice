import type { ReactNode } from 'react'
import PromptPanel from '@/components/ui/PromptPanel'
import type { PromptStatus } from '@/lib/state-copy'

/** A state of the page to ask, on the site's one panel for states. Its words are by the server's codes (`lib/model-lab/question/words.ts`). */
export default function AskNotice({ status, label, title, says, actions, heading = 'h2' }: { status: PromptStatus; label: string; title: string; says: ReactNode; actions?: ReactNode; heading?: 'h2' | 'h3' }) {
  return <PromptPanel surface="inline" compact status={status} statusLabel={label} title={title} description={says} headingLevel={heading} actions={actions} />
}
