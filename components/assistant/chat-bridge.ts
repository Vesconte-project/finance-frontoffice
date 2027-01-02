import { OPENROUTER_KEYS } from '../../lib/assistant/connection'
import { labAnswer } from '../../lib/assistant/lab-test'
import { ROOM_FROM } from '../page-room/room-from'
import { newFrame, portOf } from './chat-frame'
import { numberFacts } from './frame/facts'
import {
  CONNECT_CHANNEL, CONNECT_PATH, FRAME_HEIGHT, LOGIN_KEY, MAX_CALLS, MAX_MOVES, MAX_QUESTION,
  cleanText, looksLikeKey, parseConnectAnswer, parseFrameMessage, parsePageMessage,
  type BoxOutcome, type ChatPage, type FrameMessage, type MoveStatus, type Outcome, type PageMessage, type StopReason, type ToolArguments, type View,
} from './frame/protocol'

const HELP = { openrouter_keys: OPENROUTER_KEYS, openrouter_credits: 'https://openrouter.ai/settings/credits' } as const
const LOGIN_LIFETIME = 10 * 60_000
/** A little more than the frame gives a question, for a frame that never says it is done. */
const QUESTION_LIFETIME = 65_000
/** Where the panel stands beside the page at full height, with room for the band over the connect step. */
const BAND = `${ROOM_FROM} and (min-height: 40rem)`

export type ToolAnswer = { result: unknown } | { error: string }
export type ChatState = { ready: boolean; connected: boolean; view: View; busy: boolean; outcome: Outcome | null; height: number; /** The conversation holds a prepared test. */ tests: boolean }
export type AskOutcome = 'sent' | 'empty' | 'too_long' | 'looks_like_key' | 'not_connected' | 'no_page' | 'busy'

export type Kept = Omit<Extract<FrameMessage, { type: 'keep' }>, 'type'>

export type ChatBridgeOptions = ChatPage & {
  /** The address the frame is served from (`lib/assistant/addresses.ts`), which is not this page's. */
  origin: string
  /** The closed box this browser keeps for the reader, if any. */
  box: () => string | null
  /** Where the frame is put. It must stay in the document: moving a frame reloads it. */
  container: HTMLElement
  callTool: (name: string, input: ToolArguments, signal: AbortSignal) => Promise<ToolAnswer>
  goTo: (destination: string, signal: AbortSignal) => Promise<MoveStatus>
  /** Opens the test the reader pressed the button of, by what follows `#` in its link. */
  openTest: (link: string) => void
  onChange: (state: ChatState) => void
  /** The reader connected. */
  onKeep?: (kept: Kept) => void
  /** What came of the box the frame was given, or made. */
  onBox?: (outcome: BoxOutcome, box: string) => void
  /** The reader had this browser forget the key, in this frame when `here`. The key has this date at OpenRouter. */
  onForget: (worksUntil: number | null, here: boolean) => void
  /** The frame does not know the messages of this page: one of them is of another version of the site. */
  onOtherVersion?: () => void
  /** The reader asked, inside the frame, for the last question to be asked again. */
  onAgain?: () => void
  /** The reader pressed Escape inside the frame. */
  onEscape?: () => void
}

const NEW_STATE: ChatState = { ready: false, connected: false, view: 'connect', busy: false, outcome: null, height: FRAME_HEIGHT.min, tests: false }

type Question = { id: number; calls: number; moves: number; seen: Set<string>; stop: AbortController; timer: number }

export function openRouterLoginUrl(origin: string, codeChallenge: string, state: string): string {
  const url = new URL('https://openrouter.ai/auth')
  url.search = new URLSearchParams({
    callback_url: `${origin}${CONNECT_PATH}`,
    code_challenge: codeChallenge,
    code_challenge_method: 'S256',
    state,
    limit: String(LOGIN_KEY.dollars),
    expiration: `${LOGIN_KEY.days}-days`,
    key_label: 'Vesconte',
  }).toString()
  return url.toString()
}

/** Whether a click or a key of the reader's is fresh. */
const pressed = () => !navigator.userActivation || navigator.userActivation.isActive

/** The address of a source the page may open: a filing at the SEC, or a page of this site. */
export function sourceAddress(url: string, origin: string): string | null {
  if (!url) return null
  try {
    const address = new URL(url, origin)
    if (address.username || address.password) return null
    return address.origin === 'https://www.sec.gov' || address.origin === origin ? address.href : null
  } catch {
    return null
  }
}

/**
 * The page's side of the chat frame. It owns the frame and its port, answers its
 * messages and opens every window. The reader's connection is a closed box here.
 */
export class ChatBridge {
  #options: ChatBridgeOptions
  #frame!: HTMLIFrameElement
  #port: MessagePort | null = null
  /** The box the frame was last given, or made. */
  #box: string | null = null
  #state: ChatState = NEW_STATE
  #question: Question | null = null
  #questionCount = 0
  /** What the frame was last told of the page; null when the page has nothing it can take. */
  #page: PageMessage | null = null
  /** The address behind each fact this page received, by the id it gave it. */
  #sources = new Map<string, string>()
  #factCount = 0
  /** The link of each prepared test, by the id the frame knows it by. */
  #tests = new Map<string, string>()
  #testCount = 0
  #login: { state: string; until: number; channel: BroadcastChannel } | null = null
  #height = 0
  #drawing = 0
  #band = window.matchMedia(BAND)

  constructor(options: ChatBridgeOptions) {
    this.#options = options
    this.#mount()
  }

  get state(): ChatState {
    return this.#state
  }

  ask(question: string): AskOutcome {
    const text = question.trim()
    if (!text) return 'empty'
    if (text.length > MAX_QUESTION) return 'too_long'
    if (looksLikeKey(text)) return 'looks_like_key'
    if (!this.#state.connected) return 'not_connected'
    if (!this.#page) return 'no_page'
    if (this.#question) return 'busy'
    const id = ++this.#questionCount
    this.#question = { id, calls: 0, moves: 0, seen: new Set(), stop: new AbortController(), timer: window.setTimeout(() => this.#stop('time'), QUESTION_LIFETIME) }
    this.#send({ type: 'ask', question: id, text })
    this.#change({ busy: true, outcome: null })
    return 'sent'
  }

  /** Ends the question. A silent stop leaves no trace of it: the page says why itself. */
  stop(silent = false) {
    this.#stop(silent ? 'page' : 'reader')
  }

  /** Shows the settings, or the conversation again. The frame ignores it until the reader has connected. */
  show(view: 'talk' | 'settings') {
    this.#send({ type: 'show', view })
  }

  /** The reader connected (the tools), or moved to another part, subject or theme. */
  update(page: Partial<ChatPage>) {
    if (page.context && page.context.subject !== this.#options.context.subject) this.#stop('subject')
    this.#options = { ...this.#options, ...page }
    this.#sendPage()
  }

  /** Hands the frame the box of this browser, as it is now. */
  open() {
    this.#box = this.#options.box()
    this.#send({ type: 'open', box: this.#box })
  }

  /** Drops the frame, with the key and the conversation it holds, and starts a new one. */
  restart() {
    this.destroy()
    this.#mount()
  }

  destroy() {
    window.removeEventListener('message', this.#onWindowMessage)
    this.#band.removeEventListener('change', this.#sendPage)
    this.#endQuestion('failed')
    cancelAnimationFrame(this.#drawing)
    this.#drawing = 0
    this.#endLogin()
    this.#port?.close()
    this.#port = null
    this.#sources.clear()
    this.#tests.clear()
    this.#frame.remove()
  }

  #mount() {
    const frame = newFrame(this.#options.origin)
    frame.style.cssText = `display:block;width:100%;min-height:0;border:0;height:${FRAME_HEIGHT.min}px`
    let loads = 0
    // A frame that loads a second document is no longer the one this page started.
    frame.addEventListener('load', () => {
      if (++loads > 1 && this.#frame === frame) this.restart()
    })
    this.#frame = frame
    window.addEventListener('message', this.#onWindowMessage)
    this.#band.addEventListener('change', this.#sendPage)
    this.#options.container.append(frame)
    this.#change(NEW_STATE)
  }

  #sendPage = () => {
    const { context, theme, tools, destinations } = this.#options
    this.#page = parsePageMessage({
      type: 'context',
      context: {
        subject: context.subject, noun: context.noun, name: cleanText(context.name, 120), short: cleanText(context.short, 40),
        about: context.about.map(({ label, value }) => ({ label, value: cleanText(value, 120) })),
      },
      theme,
      band: this.#band.matches,
      tools: [...tools],
      destinations: destinations.map(({ id, label }) => ({ id, label: cleanText(label, 80) })),
    })
    if (this.#page) this.#send(this.#page)
  }

  #send(message: PageMessage) {
    this.#port?.postMessage(message)
  }

  #change(change: Partial<ChatState>) {
    this.#state = { ...this.#state, ...change }
    this.#options.onChange(this.#state)
  }

  #stop(why: StopReason) {
    if (!this.#question) return
    this.#send({ type: 'stop', why })
    this.#endQuestion(why === 'reader' ? 'stopped' : 'failed')
  }

  #endQuestion(outcome: Outcome) {
    if (!this.#question) return
    const { stop, timer } = this.#question
    this.#question = null
    clearTimeout(timer)
    stop.abort()
    this.#change({ busy: false, outcome })
  }

  /** Gives the port once, to the frame this page created. */
  #onWindowMessage = (event: MessageEvent) => {
    const port = this.#port ? null : portOf(event, this.#frame, this.#options.origin)
    if (port === 'other-version') return this.#options.onOtherVersion?.()
    if (!port) return
    this.#port = port
    port.onmessage = ({ data }) => {
      const message = this.#port === port ? parseFrameMessage(data) : null
      if (message) void this.#receive(message)
    }
    this.#sendPage()
    this.open()
  }

  /** Takes the last height sent, once for each time the page draws. */
  #resize(height: number) {
    this.#height = Math.min(FRAME_HEIGHT.max, Math.max(FRAME_HEIGHT.min, Math.ceil(height)))
    this.#drawing ||= requestAnimationFrame(() => {
      this.#drawing = 0
      this.#frame.style.height = `${this.#height}px`
      this.#change({ height: this.#height })
    })
  }

  async #receive(message: FrameMessage) {
    switch (message.type) {
      case 'state':
        // Its first is the answer to the box.
        return this.#change({ ready: true, connected: message.connected, view: message.view })
      case 'done':
        return message.question === this.#question?.id ? this.#endQuestion(message.outcome) : undefined
      case 'ask_again':
        if (message.question === this.#questionCount && !this.#question) this.#options.onAgain?.()
        return
      case 'keep': {
        const { box, until, worksUntil } = message
        this.#box = box
        return this.#options.onKeep?.({ box, until, worksUntil })
      }
      case 'box':
        return this.#box ? this.#options.onBox?.(message.outcome, this.#box) : undefined
      case 'forget':
        return this.#options.onForget(message.worksUntil, message.here)
      case 'escape':
        return this.#options.onEscape?.()
      case 'resize':
        return this.#resize(message.height)
      case 'call_tool':
        return this.#callTool(message)
      case 'go_to':
        return this.#goTo(message)
      case 'connect':
        return this.#startLogin(message)
      case 'open_help':
        return this.#open(HELP[message.id])
      case 'open_source': {
        const address = this.#sources.get(message.factId)
        if (address) this.#open(address)
        return
      }
      case 'open_test': {
        const link = this.#tests.get(message.testId)
        if (link && pressed()) this.#options.openTest(link)
      }
    }
  }

  async #callTool({ question: id, callId, name, arguments: input }: Extract<FrameMessage, { type: 'call_tool' }>) {
    const question = this.#question
    if (question?.id !== id || question.seen.has(callId)) return
    question.seen.add(callId)
    const refuse = (error: string) => this.#send({ type: 'tool_result', callId, result: null, facts: [], test: null, toChange: null, counts: [], error })
    if (++question.calls > MAX_CALLS) return refuse('too_many_calls')
    if (!this.#options.tools.includes(name)) return refuse('unknown_tool')
    let answer: ToolAnswer
    try {
      answer = await this.#options.callTool(name, input, question.stop.signal)
    } catch {
      answer = { error: 'data_unavailable' }
    }
    if (this.#question !== question) return
    /** One that is larger than the frame takes is no answer. */
    const give = (result: Omit<Extract<PageMessage, { type: 'tool_result' }>, 'type' | 'callId' | 'error'>) => {
      const message = parsePageMessage({ type: 'tool_result', callId, ...result, error: null })
      return message ? this.#send(message) : refuse('data_unavailable')
    }
    if ('error' in answer) return refuse(/^[a-z_]{1,40}$/.test(answer.error) ? answer.error : 'data_unavailable')

    const lab = labAnswer(answer.result)
    if (lab) {
      const test = lab.test && { id: this.#testId(lab.test.link), ...lab.test.card }
      if (test) this.#change({ tests: true })
      return give({ result: lab.result, facts: [], test, toChange: lab.toChange, counts: lab.counts })
    }
    const { result, facts } = numberFacts(answer.result, input.ticker, () => `f${++this.#factCount}`, (url) => sourceAddress(url, location.origin))
    for (const { fact, url } of facts) if (url) this.#sources.set(fact.id, url)
    give({ result, facts: facts.map(({ fact }) => fact), test: null, toChange: null, counts: [] })
  }

  /** The same test prepared again keeps its id. */
  #testId(link: string): string {
    const known = [...this.#tests].find(([, other]) => other === link)?.[0]
    const id = known ?? `t${++this.#testCount}`
    this.#tests.set(id, link)
    return id
  }

  async #goTo({ question: id, callId, destination }: Extract<FrameMessage, { type: 'go_to' }>) {
    const question = this.#question
    if (question?.id !== id || question.seen.has(callId)) return
    question.seen.add(callId)
    let status: MoveStatus = 'cancelled'
    if (++question.moves <= MAX_MOVES && this.#options.destinations.some(({ id }) => id === destination)) {
      status = await this.#options.goTo(destination, question.stop.signal).catch((): MoveStatus => 'cancelled')
    }
    if (this.#question === question) this.#send({ type: 'moved', callId, status })
  }

  #startLogin({ codeChallenge, state }: Extract<FrameMessage, { type: 'connect' }>) {
    if (!this.#open(openRouterLoginUrl(location.origin, codeChallenge, state))) return
    this.#endLogin()
    const channel = new BroadcastChannel(CONNECT_CHANNEL)
    this.#login = { state, until: Date.now() + LOGIN_LIFETIME, channel }
    channel.onmessage = ({ data }) => {
      const answer = parseConnectAnswer(data)
      if (!answer || !this.#login || answer.state !== this.#login.state) return
      if (Date.now() <= this.#login.until) this.#send({ type: 'oauth_code', ...answer })
      this.#endLogin()
    }
  }

  #endLogin() {
    this.#login?.channel.close()
    this.#login = null
  }

  /** Opens a window only while the reader's own click is fresh. */
  #open(address: string): boolean {
    if (!pressed()) return false
    window.open(address, '_blank', 'noopener,noreferrer')
    return true
  }
}
