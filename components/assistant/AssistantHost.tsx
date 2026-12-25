'use client'

import { useLayoutEffect, useSyncExternalStore } from 'react'
import dynamic from 'next/dynamic'
import { useAuth } from '@clerk/nextjs'
import { setConnectionReader } from '@/lib/assistant/connection'
import { readAssistantOpen, setAssistantReader, subscribeAssistantOpen } from './open'

const AssistantPanel = dynamic(() => import('./AssistantPanel'), { ssr: false })

/**
 * Loads the assistant once the server says this reader has it (`AssistantForReader`), and keeps it
 * from then on: a conversation lives in a frame, which would start again if it left the document.
 * On a page without the assistant it is hidden. Until then no page carries its code.
 *
 * The answer was for one reader: it goes with them, and the next page asks again. So does the
 * connection of their AI that this browser keeps, which is all that is looked at on a page without the assistant.
 */
export default function AssistantHost() {
  const { userId } = useAuth()
  const open = useSyncExternalStore(subscribeAssistantOpen, readAssistantOpen, () => null)
  useLayoutEffect(() => {
    setAssistantReader(userId)
    setConnectionReader(userId)
  }, [userId])
  // A conversation ends where the chat does.
  return open ? <AssistantPanel key={String(open.chat)} chat={open.chat} /> : null
}
