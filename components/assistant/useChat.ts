'use client'

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type RefObject } from 'react'
import { useAuth } from '@clerk/nextjs'
import { boxOf, boxWas, connectionEnded, disconnect, keepConnection, keptFor, letGo, readConnection, subscribeConnection, unkeptFor } from '@/lib/assistant/connection'
import type { ToolArguments, ToolErrorCode, ToolName, ToolsError } from '@/lib/assistant/tools-client'
import { marketLimitWait } from '@/lib/market-limit'
import type { AskOutcome, ChatBridge, ChatState } from './chat-bridge'
import { looksLikeKey, type ChatPage, type MoveStatus } from './frame/protocol'

export type ChatProblem =
  | { id: 'assistant.limit'; wait: string }
  | { id: 'assistant.signed-out' | 'assistant.off' | 'assistant.no-access' | 'assistant.failed' }

/** The conversation did not open: its code did not load, its frame did not answer, or the page and the frame are not of versions that go together. */
export type OpenFailure = 'code' | 'frame' | 'version'
/** Where a question without an answer still stands: in the conversation with the reason, on the page, which says why itself, or nowhere. */
export type Stands = 'conversation' | 'page' | 'nowhere'
/** The reader was disconnected in this browser. `worksUntil`: the date the key has at OpenRouter, or null when it has none that is known. */
export type Disconnected = { worksUntil: number | null }
const OPENING_LIFETIME = 10_000

/** Refusals the model can answer about; any other ends the question. */
const FOR_THE_MODEL = new Set<ToolErrorCode>(['unknown_tool', 'invalid_arguments', 'company_not_found', 'data_unavailable'])

function problemOf({ code, retryAfter }: ToolsError): ChatProblem {
  switch (code) {
    case 'budget_exceeded': return { id: 'assistant.limit', wait: marketLimitWait({ minutes: retryAfter && Math.ceil(retryAfter / 60) }) }
    case 'signed_out': return { id: 'assistant.signed-out' }
    case 'ai_access_unavailable': return { id: 'assistant.off' }
    case 'account_unavailable': return { id: 'assistant.no-access' }
    default: return { id: 'assistant.failed' }
  }
}

type Tools = { list: () => Promise<string[]>; run: (name: string, input: Record<string, unknown>) => Promise<unknown> }
type Live = {
  bridge: ChatBridge
  client: Tools
  tools: Promise<string[]> | null
  toolsRead: boolean
  /** Settles with the frame's first answer: whether the reader is connected. */
  opened: Promise<boolean>
}
/** A question and the subject it is about. */
type Asked = { question: string; about: string }

/**
 * The reader's conversation, in a frame from `origin` put in `container` by `start`: when they
 * connect, or at once where this browser is connected already. It ends when they are disconnected,
 * here or in another tab, and with this component. The tools are read from the backend only once
 * the reader's AI is connected.
 */
export function useChat({ origin, container, page, goTo, openTest, onUnanswered, onLeft, onShortLived, onAgain, onEscape }: {
  /** Null where there is no chat. */
  origin: string | null
  container: RefObject<HTMLElement | null>
  page: Omit<ChatPage, 'tools'>
  goTo: (destination: string) => Promise<MoveStatus>
  openTest: (link: string) => void
  /** A question ended without an answer, though the reader did not stop it or leave its subject. */
  onUnanswered: (question: string, stands: Stands) => void
  /** The conversation ended with the connection; `here` when the reader asked for it in the conversation itself. */
  onLeft: (here: boolean) => void
  /** The reader connected in a browser that keeps nothing of it. */
  onShortLived: () => void
  /** The reader asked, in the conversation, for this question to be asked again. */
  onAgain: (question: string) => void
  /** Escape was pressed inside the conversation. */
  onEscape: () => void
}) {
  const { userId, getToken } = useAuth()
  const [state, setState] = useState<ChatState | null>(null)
  const [problem, setProblem] = useState<ChatProblem | null>(null)
  const [loading, setLoading] = useState(false)
  const [failure, setFailure] = useState<OpenFailure | null>(null)
  /** A question waits for the tools to be read. */
  const [waiting, setWaiting] = useState(false)
  const [left, setLeft] = useState<Disconnected | null>(null)
  /** This browser keeps a connection for this reader, by which the conversation opens connected. */
  const connection = useSyncExternalStore(subscribeConnection, () => (origin ? readConnection(userId) : null), () => null)
  const over = useSyncExternalStore(subscribeConnection, () => connectionEnded(userId), () => false)
  const kept = useSyncExternalStore(subscribeConnection, () => keptFor(userId), () => null)
  const unkept = useSyncExternalStore(subscribeConnection, () => unkeptFor(userId), () => null)
  const live = useRef<Live | null>(null)
  /** The conversation is open or opening; settles once its frame was put in the page. */
  const beginning = useRef<Promise<void> | null>(null)
  const starting = useRef(0)
  const asking = useRef(0)
  const asked = useRef<Asked | null>(null)
  const last = useRef('')
  const latest = useRef({ page, goTo, openTest, getToken, onUnanswered, onLeft, onShortLived, onAgain, onEscape })
  useEffect(() => { latest.current = { page, goTo, openTest, getToken, onUnanswered, onLeft, onShortLived, onAgain, onEscape } })

  const { context, theme, destinations } = page
  useEffect(() => live.current?.bridge.update({ context, theme, destinations }), [context, theme, destinations])

  const end = useCallback(() => {
    starting.current += 1
    asking.current += 1
    live.current?.bridge.destroy()
    live.current = null
    beginning.current = null
    letGo()
    setState(null)
    setProblem(null)
    setLoading(false)
    setFailure(null)
    setWaiting(false)
    setLeft(null)
  }, [])
  useEffect(() => end, [end])

  const fail = useCallback((reason: OpenFailure) => {
    end()
    setFailure(reason)
  }, [end])
  const opening = loading || (state !== null && !state.ready)
  useEffect(() => {
    if (!opening) return
    const timer = window.setTimeout(() => fail('frame'), OPENING_LIFETIME)
    return () => window.clearTimeout(timer)
  }, [opening, fail])

  const giveBack = useCallback(({ question, about }: Asked, stands: Stands) => {
    if (about === latest.current.page.context.subject) latest.current.onUnanswered(question, stands)
  }, [])

  /** The tools for this session, read once; a failed read, or a tool found closed, is asked for again by the next question. */
  const readTools = useCallback((current: Live) => {
    current.tools ??= current.client.list().then((tools) => {
      if (live.current === current) current.bridge.update({ tools })
      current.toolsRead = true
      return tools
    })
    current.tools.catch(() => { current.tools = null })
    return current.tools
  }, [])

  /** Ends the conversation with the connection. Without `how`, the key ended. */
  const leave = useCallback((how: Disconnected | null, here: boolean) => {
    const open = asked.current
    asked.current = null
    end()
    setLeft(how)
    latest.current.onLeft(here)
    if (open) giveBack(open, 'nowhere')
  }, [end, giveBack])

  // Another tab or the account page disconnected this browser, or another tab connected it or found its key ended.
  const before = useRef(kept)
  useEffect(() => {
    const was = before.current
    before.current = kept
    const bridge = live.current?.bridge
    if (was === kept || !bridge) return
    const { connected } = bridge.state
    if (kept?.box) {
      if (!connected && !kept.stuck) bridge.open()
    } else if (kept) {
      if (connected) leave(null, false)
    // What the frame holds past its end it says itself, at the next question.
    } else if (was?.box && Date.now() < was.until && (connected || !was.stuck)) leave({ worksUntil: was.worksUntil }, false)
  }, [kept, leave])

  // The same where the browser kept nothing: the conversation is all there was of the connection.
  const had = useRef(unkept)
  useEffect(() => {
    const was = had.current
    had.current = unkept
    if (was && !unkept && live.current?.bridge.state.connected) leave({ worksUntil: was.worksUntil }, false)
  }, [unkept, leave])

  const begin = useCallback(async () => {
    const attempt = starting.current
    if (!origin || !userId) return
    setLoading(true)
    const code = await Promise.all([
      import('./chat-bridge'), import('@/lib/assistant/tools-client'), import('@/lib/platform-client'),
    ]).catch(() => null)
    const holder = container.current
    if (attempt !== starting.current || !holder) return
    if (!code) return fail('code')
    setLoading(false)
    const [{ ChatBridge: Bridge }, { createToolsClient, ToolsError }, { createPlatformClient }] = code
    const client = createToolsClient(createPlatformClient({ baseUrl: 'same-origin', getToken: () => latest.current.getToken() }))
    const tools: Tools = {
      list: async () => (await client.list()).tools.map(({ name }) => name),
      run: (name, input) => client.run(name as ToolName, input as ToolArguments[ToolName]),
    }
    let connected = false
    let dropped = false
    let answered: (connected: boolean) => void = () => {}
    const opened = new Promise<boolean>((resolve) => { answered = resolve })
    const bridge = new Bridge({
      ...latest.current.page,
      origin,
      box: () => boxOf(userId),
      container: holder,
      tools: [],
      callTool: async (name, input, signal) => {
        try {
          return { result: await tools.run(name, input) }
        } catch (error) {
          const refusal = error instanceof ToolsError ? error : new ToolsError('internal_error')
          if (refusal.code === 'ai_access_unavailable' && live.current?.bridge === bridge) Object.assign(live.current, { tools: null, toolsRead: false })
          if (!signal.aborted && !FOR_THE_MODEL.has(refusal.code)) {
            setProblem(problemOf(refusal))
            dropped = true
            bridge.stop(true)
            dropped = false
          }
          return { error: refusal.code }
        }
      },
      goTo: (destination) => latest.current.goTo(destination),
      openTest: (link) => latest.current.openTest(link),
      onKeep: (made) => { if (!keepConnection(userId, made)) latest.current.onShortLived() },
      onBox: boxWas,
      onForget: (worksUntil, here) => {
        leave({ worksUntil }, here)
        disconnect()
      },
      onOtherVersion: () => fail('version'),
      onAgain: () => latest.current.onAgain(last.current),
      onEscape: () => latest.current.onEscape(),
      onChange: (next) => {
        if (attempt !== starting.current) return
        setState(next)
        if (next.ready) answered(next.connected)
        if (connected && !next.connected) letGo()
        if (next.connected && !connected && live.current) readTools(live.current).catch(() => {})
        connected = next.connected
        if (!next.outcome || !asked.current) return
        const ended = asked.current
        asked.current = null
        // The conversation holds nothing of a question that found the key ended.
        if (next.outcome === 'failed') giveBack(ended, dropped ? 'page' : next.connected ? 'conversation' : 'nowhere')
      },
    })
    live.current = { bridge, client: tools, tools: null, toolsRead: false, opened }
  }, [origin, userId, container, fail, giveBack, leave, readTools])

  /** Opens the conversation, once. */
  const start = useCallback(() => {
    if (beginning.current) return
    end()
    beginning.current = begin()
  }, [begin, end])

  const ask = useCallback(async (question: string): Promise<AskOutcome | 'failed' | 'stopped'> => {
    if (looksLikeKey(question)) return 'looks_like_key'
    const turn = ++asking.current
    const { subject: about } = latest.current.page.context
    setProblem(null)
    setLeft(null)
    if (beginning.current && !live.current?.bridge.state.ready) {
      setWaiting(true)
      await beginning.current
      await live.current?.opened
      if (turn !== asking.current) return 'stopped'
      setWaiting(false)
    }
    const current = live.current
    if (!current?.bridge.state.connected) return 'not_connected'
    if (!current.toolsRead) {
      setWaiting(true)
      const refusal = await readTools(current).then(() => null, (error: ToolsError) => error)
      if (turn !== asking.current) return 'stopped'
      setWaiting(false)
      if (refusal) {
        setProblem(problemOf(refusal))
        giveBack({ question, about }, 'page')
        return 'failed'
      }
      // The reader went on to another subject meanwhile.
      if (about !== latest.current.page.context.subject) return 'stopped'
    }
    const outcome = current.bridge.ask(question)
    if (outcome === 'sent') {
      asked.current = { question, about }
      last.current = question
    }
    if (outcome === 'no_page') {
      setProblem({ id: 'assistant.failed' })
      giveBack({ question, about }, 'page')
    }
    return outcome
  }, [giveBack, readTools])

  const stop = useCallback(() => {
    asking.current += 1
    setWaiting(false)
    live.current?.bridge.stop()
  }, [])

  const show = useCallback((view: 'talk' | 'settings') => live.current?.bridge.show(view), [])

  return {
    signedIn: Boolean(userId), state, view: state?.ready ? state.view : null, show, opening, failure, waiting, problem, start, ask, stop, left,
    /** The conversation opens by itself: this browser is connected already. */
    returning: connection !== null && !(state?.ready ?? false),
    /** The key of the connection this browser had has ended. */
    over,
    clearProblem: useCallback(() => setProblem(null), []),
  }
}
