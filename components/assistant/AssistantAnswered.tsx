'use client'

import { useEffect } from 'react'
import { setAssistantOpen, type AssistantAnswer } from './open'

/** Hands the server's answer to `AssistantHost`, outside the page. It takes nothing back when it goes: the next page brings its own. */
export default function AssistantAnswered({ answer }: { answer: AssistantAnswer }) {
  // Every answer of the server is a new object, and counts though it says the same as the last.
  useEffect(() => setAssistantOpen(answer), [answer])
  return null
}
