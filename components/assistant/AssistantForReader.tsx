import { Suspense, type ReactNode } from 'react'
import { chatFrameOrigin } from '@/lib/assistant/addresses'
import { getViewerUserId } from '@/lib/auth'
import { readOpenFeatures } from '@/lib/surface-access'
import AssistantAnswered from './AssistantAnswered'

/** The document loads until this answer comes. After it the answer is not known: it opens nothing more, and what is on screen stays. */
const LIMIT_MS = 4_000

type Props = { children?: ReactNode }

/**
 * Asks, on the server, whether this reader has the assistant, beside the page, which never waits
 * for it. `children` are what the page reads for the assistant alone.
 */
export default function AssistantForReader({ children }: Props) {
  return <Suspense fallback={null}><Answer>{children}</Answer></Suspense>
}

/** The chat is part of the panel, so it is never open without it, nor without an address for its frame. */
async function Answer({ children }: Props) {
  const [reader, { open, read }] = await Promise.all([getViewerUserId(), readOpenFeatures(['assistant.jumps', 'assistant.chat'], LIMIT_MS)])
  if (!open.has('assistant.jumps')) return <AssistantAnswered answer={{ open: null, read, reader }} />
  return (
    <>
      <AssistantAnswered answer={{ open: { chat: open.has('assistant.chat') ? chatFrameOrigin() : null }, read, reader }} />
      {children}
    </>
  )
}
