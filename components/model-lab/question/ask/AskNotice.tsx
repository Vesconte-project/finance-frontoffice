import type { ReactNode } from 'react'
import PromptPanel from '@/components/ui/PromptPanel'
import { stateCopy, type ActionStateId } from '@/lib/state-copy'

export type AskState = Extract<ActionStateId, `lab.question.ask-${string}`>

/** A state of the page to ask, on the site's one panel for states. `says` is a fixed sentence by the server's code. */
export default function AskNotice({ id, says, actions }: { id: AskState; says: string; actions: (primary: string) => ReactNode }) {
  const { surface, status, statusLabel, title, description, primary } = stateCopy(id, { name: says })
  return <PromptPanel surface={surface} compact status={status} statusLabel={statusLabel} title={title} description={description} headingLevel="h2" actions={actions(primary)} />
}
