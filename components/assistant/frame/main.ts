import { NETWORK, STAR } from '../../../lib/assistant/star'
import { DAILY_LIMIT, alone, chooseDailyLimit, close, dailyLimit, forgetSecret, hold, noBox, open, type Held } from './box'
import { formatFullDay } from '../../../lib/format-date'
import { AnswerReader, type LeftOut, type Part, type Piece } from './answer'
import { ANSWER, BUTTONS, CONNECT, ENDED, PROBLEMS, SETTINGS } from './copy'
import { DOWN, button, drawing, element, icon, type Shape } from './dom'
import { factName, factValue } from './facts'
import { failed, runQuestion } from './loop'
import { DEFAULT_MODEL, ProviderError, exchangeCode, listModels, newLogin, readKey, streamChat, type KeyReading, type Login, type Message } from './openrouter'
import {
  FRAME_VERSIONS, LOGIN_KEY, looksLikeKey, parsePageMessage, parsePort, readyMessage,
  type ChatPage, type ChatTool, type Fact, type FrameMessage, type HelpId, type LabTest, type Outcome, type PageMessage, type StopReason, type View,
} from './protocol'
import TOOLS from './tools.json'
import { holdButtons, markCurrent, testCard, toButton } from './test-card'

/*
 * Runs inside the chat's frame, at an address of its own, and speaks with OpenRouter. The page keeps
 * the key for the next visit in a closed box (./box.ts).
 */

/** The one site that may show this frame, written in when it is built (`document.ts`). */
declare const SITE_ORIGIN: string

// This page speaks to OpenRouter alone.
for (const name of ['RTCPeerConnection', 'webkitRTCPeerConnection']) Reflect.deleteProperty(self, name)

const TIME_LIMIT = 60_000
const MINUTE = 60_000
const MAX_A_MINUTE = 10

/** Why a question goes no further, said by the frame itself. */
class HeldBack extends Error {
  constructor(readonly problem: 'often' | 'day' | 'spent' | 'unread') {
    super(problem)
  }
}
/** Problems that asking again may get past. */
const PASSING = new Set<keyof typeof PROBLEMS>(['busy', 'failed', 'cut', 'unread'])
/** Problems the reader solves at OpenRouter, and where. */
const AT_OPENROUTER: Partial<Record<keyof typeof PROBLEMS, [string, HelpId]>> = {
  credit: [BUTTONS.credits, 'openrouter_credits'],
  spent: [BUTTONS.raise, 'openrouter_keys'],
}

let port: MessagePort | null = null
let page: ChatPage | null = null
/** The reader's key, while they are connected. */
let held: Held | null = null
/** This browser keeps the connection for the next visit. */
let lasting = false
let view: View = 'connect'
let login: Login | null = null
let running: AbortController | null = null
let conversation: Message[] = []
let divider: HTMLElement | null = null
let calls = 0
/** What stays in view while text comes: the last question, the end for a reader who went there, or nothing. */
let follows: (() => number) | null = latest
/** Where the conversation was last seen, whether this frame or the reader put it there. */
let put = 0
const facts = new Map<string, Fact>()
/** The stocks of the tests prepared in this conversation. */
const stocks = new Set<string>()
/** The last question that prepared a test: its tests are the ones at hand. */
let atHand = 0
/** A question that is to be asked again, while the cards it holds wait for it. */
let again: { id: number; question: string; entry: HTMLElement; tests: HTMLElement; toChange: string[] } | null = null
/** Tells the frames of the other tabs that the browser forgot the key, with the name of its secret. */
const forgotten = new BroadcastChannel('vesconte-chat-forgotten')
/** Tells the frames of the other tabs that the daily limit is another. */
const dailyChanged = new BroadcastChannel('vesconte-chat-daily')
/** The question that stopped at the daily limit may be asked again once the limit is above what was spent. */
let goOn: (() => void) | null = null
/** That question has no answer and nothing said of it: it goes when the reader asks another in its place. */
let passOver: (() => void) | null = null
const waiting = new Map<string, (message: Extract<PageMessage, { callId: string }>) => void>()

const send = (message: FrameMessage) => port?.postMessage(message)

const star = () => drawing('star', 24, 24, [['path', { d: STAR }]])
const FORWARD = 'M9 6l6 6-6 6'

function network(): SVGElement {
  const { width, height, lines, dots, disc, star } = NETWORK
  const svg = drawing('network', width, height, [
    ...lines.map(({ near, ...line }): Shape => ['line', { ...line, class: near ? 'near' : '' }]),
    ...dots.map((dot): Shape => ['circle', dot]),
    ['circle', { ...disc, class: 'disc' }],
    ['path', star],
  ])
  svg.setAttribute('preserveAspectRatio', 'xMidYMid slice')
  return svg
}

/** Rows of a name and what is true of it. */
const rowsOf = (rows: readonly (readonly [string, string])[]) => rows.map(([name, what]) => {
  const row = element('div')
  row.append(element('dt', '', name), element('dd', '', what))
  return row
})

const dollars = (amount: number) => (amount > 0 && amount < 0.01 ? SETTINGS.little : `$${Number.isInteger(amount) ? amount : amount.toFixed(2)}`)

/** A choice, with its name over it. */
function choice(id: string, name: string, options: [name: string, value: string][]) {
  const field = element('div', 'field')
  const label = element('label', '', name)
  const select = element('select')
  label.htmlFor = select.id = id
  select.append(...options.map((option) => new Option(...option)))
  field.append(label, select, icon(DOWN))
  return { field, select }
}

const root = element('main')

// Connect
const connect = element('section', 'step connect')
const band = element('div', 'band')
band.hidden = true
band.append(network())
const lead = element('p', 'lead')
const terms = element('dl')
terms.append(...rowsOf(CONNECT.terms.map((term) => term.map((words) => words.replace('{dollars}', String(LOGIN_KEY.dollars)).replace('{days}', String(LOGIN_KEY.days)).replace('{amount}', dollars(DAILY_LIMIT.first))) as [string, string])))
const status = element('p', 'status')
status.setAttribute('role', 'status')
const connectButton = button('primary', BUTTONS.connect, () => {
  if (login) send({ type: 'connect', codeChallenge: login.codeChallenge, state: login.state })
})
connect.append(
  band, element('h1', '', CONNECT.title), status, lead,
  terms, connectButton, element('p', 'note', CONNECT.note),
)

// Talk
const log = element('div', 'log')
log.tabIndex = 0
log.setAttribute('role', 'log')
log.setAttribute('aria-label', 'Answers')
log.addEventListener('scroll', () => {
  // A conversation that got shorter is moved up to its new end, and `fit` follows: only the reader changes what stays in view.
  const moved = log.scrollTop < put && end() - log.scrollTop <= 1
  if (!log.clientHeight || log.scrollTop === put) return
  if (!moved) follows = whereabouts()
  put = log.scrollTop
})

// Settings
const settings = element('section', 'step')
const { field: modelField, select: model } = choice('model', SETTINGS.model, [[SETTINGS.automatic, DEFAULT_MODEL]])
const { field: dailyField, select: daily } = choice('daily', SETTINGS.daily, DAILY_LIMIT.choices.map((amount) => [dollars(amount), String(amount)]))
daily.addEventListener('change', () => void chooseDailyLimit(daily.value).then(() => {
  showDaily()
  dailyChanged.postMessage(null)
}))
const keys = button('row', BUTTONS.keys, () => send({ type: 'open_help', id: 'openrouter_keys' }))
keys.append(icon(FORWARD))
const forget = button('row', BUTTONS.disconnect, () => void forgetKey())
const keyFacts = element('dl')
/** What the key spent today, as last read, against the daily limit. A new limit is said aloud. */
let spent = 0
const [today] = rowsOf([[SETTINGS.today, '']])
today.setAttribute('aria-live', 'polite')
today.setAttribute('aria-atomic', 'true')
const keyStatus = element('p', 'note')
keyStatus.setAttribute('role', 'status')
const keyAgain = button('pill', BUTTONS.again, () => { if (held) void showKey(held) })
const keyNote = element('p', 'note')
const keyRows = element('div', 'rows')
keyRows.append(keys, forget)
settings.append(
  element('h1', '', SETTINGS.title), modelField, dailyField, keyFacts, keyStatus, keyAgain, keyNote, keyRows,
)

const views: Record<View, HTMLElement> = { connect, talk: log, settings }
const parts = Object.values(views)
for (const part of parts) part.addEventListener('scroll', () => showMore())
let sentHeight = 0

/** One view at a time: the way to connect while there is no key, else the conversation or the settings. */
function go(next: View) {
  view = next
  for (const [name, part] of Object.entries(views)) part.hidden = name !== next
  send({ type: 'state', connected: held !== null, view })
  if (view !== 'settings' || !held) return
  settings.scrollTop = 0
  showDaily()
  void showKey(held)
  if (model.length === 1) {
    void listModels().then((models) => model.append(...models.map(({ id, name }) => new Option(name, id))), () => {})
  }
}

/** Holds the key from now on, and shows the conversation. */
function connected(next: Held) {
  held = next
  login = null
  go('talk')
}

async function disconnected(problem: string) {
  held = null
  go('connect')
  status.textContent = problem
  // Why the reader is here again takes the place of what the step is for.
  lead.hidden = Boolean(problem)
  connectButton.disabled = true
  login = await newLogin()
  connectButton.disabled = false
}

/** The key is of no more use: the browser drops it, and the reader connects again. */
function ended() {
  void disconnected(CONNECT.ended)
  send({ type: 'box', outcome: 'ended' })
}

/** The browser forgets the key, as the reader asked here or on a page without the conversation; the frames of the other tabs are told. */
async function forgetKey() {
  forgotten.postMessage(await forgetSecret())
  forgot(true)
}

/** The browser forgot the key: this frame drops it too, and the page ends the conversation. */
function forgot(here: boolean) {
  if (!held && !here) return
  const worksUntil = held?.worksUntil ?? null
  held = null
  running?.abort('page' satisfies StopReason)
  send({ type: 'forget', here, worksUntil })
}

/** Connects with the box this browser keeps, if it opens. */
async function reopen(box: string | null) {
  if (box === null) noBox()
  if (held) return
  const opened = box === null ? null : await open(box)
  // The reader may have connected meanwhile, or be at OpenRouter.
  if (held || (login && !opened)) return
  if (!opened) {
    if (box !== null) send({ type: 'box', outcome: 'stuck' })
    return void disconnected(box === null ? '' : CONNECT.ended)
  }
  if (Date.now() >= opened.until) return ended()
  lasting = true
  connected(opened)
  send({ type: 'box', outcome: 'opened' })
}

async function finishLogin({ code, state }: { code: string; state: string }) {
  if (!login || state !== login.state) return
  const { verifier } = login
  login = null
  connectButton.disabled = true
  status.textContent = CONNECT.connecting
  const key = await exchangeCode(code, verifier).catch(() => '')
  // Another tab may have connected meanwhile.
  if (held) return
  if (!key) return disconnected(CONNECT.notConnected)
  const reading = await readKey(key).catch(() => null)
  const next = hold(key, reading?.worksUntil ?? null)
  const box = await close(next).catch(() => null)
  lasting = box !== null
  connected(next)
  dailyChanged.postMessage(null)
  send({ type: 'keep', box, until: next.until, worksUntil: next.worksUntil })
}

/** What OpenRouter says of the key now; its date there may have changed. */
async function look(now: Held, signal?: AbortSignal): Promise<KeyReading> {
  const reading = await readKey(now.key, signal)
  now.worksUntil = reading.worksUntil
  spent = reading.today
  return reading
}

const spentOf = (amount: number, limit: number) => SETTINGS.spentOf.replace('{spent}', dollars(amount)).replace('{amount}', dollars(limit))

/** The settings show the daily limit as it is kept now, whichever tab chose it, and a question that stopped at it goes by it. */
function showDaily() {
  const amount = dailyLimit()
  daily.value = String(amount)
  const text = spentOf(spent, amount)
  if (today.lastChild!.textContent !== text) today.lastChild!.textContent = text
  if (amount > spent) goOn?.()
}

/** The settings say what the key is at OpenRouter now, read each time they open. */
async function showKey(now: Held) {
  const say = (reading: KeyReading | null, line: string) => {
    if (reading) showDaily()
    keyFacts.replaceChildren(
      ...(reading ? [
        today,
        ...rowsOf([[SETTINGS.inAll, reading.limit === null || reading.left === null ? SETTINGS.noLimit : spentOf(reading.limit - Math.max(0, reading.left), reading.limit)]]),
      ] : []),
      ...rowsOf([[SETTINGS.connected, lasting ? SETTINGS.until.replace('{date}', formatFullDay(now.until)!) : SETTINGS.untilReload]]),
    )
    keyStatus.textContent = line
    keyNote.textContent = `${SETTINGS.note} ${now.worksUntil === null ? SETTINGS.works : SETTINGS.worksUntil.replace('{date}', formatFullDay(now.worksUntil)!)}`
  }
  keyAgain.hidden = true
  say(null, SETTINGS.reading)
  try {
    const reading = await look(now)
    if (held === now) say(reading, reading.limit !== null && !reading.countsLinked ? SETTINGS.linked : '')
  } catch (error) {
    if (held !== now) return
    if (error instanceof ProviderError && error.problem === 'key') return ended()
    say(null, SETTINGS.unread)
    keyAgain.hidden = false
  }
}

const openSource = (fact: Fact) => () => send({ type: 'open_source', factId: fact.id })

/** The number alone: the list under the answer says what it is. Words say which way it went, unless it fell. */
function draw(part: Part): Node {
  if ('text' in part) return part.bold ? element('strong', '', part.text) : document.createTextNode(part.text)
  const { fact } = part
  const value = factValue(fact).replace(/^\+/, '')
  const node = fact.hasSource ? button('fact', value, openSource(fact)) : element('span', 'fact', value)
  node.dir = 'ltr'
  const { label, period } = factName(fact)
  node.title = [fact.ticker, label, period].filter(Boolean).join(' ')
  return node
}

/** A row of the list of figures: what it is, its period and its value; on hover, where it comes from. */
function factRow(fact: Fact): HTMLElement {
  const row = fact.hasSource ? button('row', '', openSource(fact)) : element('div', 'row')
  const name = element('span')
  const what = element('span')
  const company = element('b')
  company.dataset.ticker = fact.ticker
  const { label, period } = factName(fact)
  what.append(company, label)
  name.append(what, ' ', element('small', '', period))
  row.append(name, element('strong', '', factValue(fact)))
  if (fact.hasSource) row.append(icon(FORWARD))
  row.title = [fact.kind === 'calculation' && ANSWER.calculated, fact.source, fact.hasSource && ANSWER.openSource].filter(Boolean).join('. ')
  nameCompanies(row)
  return row
}

/** A figure names its company unless it is the one the page is about. */
function nameCompanies(within: ParentNode) {
  within.querySelectorAll<HTMLElement>('[data-ticker]').forEach((node) => {
    const { ticker } = node.dataset
    node.textContent = ticker && ticker !== page?.context.short ? `${ticker} ` : ''
  })
}

/** Where one answer is drawn; `restart` clears a turn that was not the answer. */
function answerView(question: string, id: number) {
  const entry = element('article')
  const body = element('div', 'answer')
  const figures = element('ul', 'rows')
  figures.setAttribute('aria-label', ANSWER.figures)
  const listed = new Set<string>()
  const tests = element('div', 'tests')
  /** What the tests that were refused have to change, in the tool's words. */
  let toChange: string[] = []
  const outside = element('p', 'note', ANSWER.outside)
  /** What is said of how it ended. */
  const ending = element('div', 'ending')
  const working = element('p', 'working')
  working.append(star(), ANSWER.working)
  const asked = element('p', 'question', question)
  asked.dir = 'auto'
  if (again?.question === question) {
    // It is the same question: its tests are still its own.
    for (const card of [...again.tests.children] as HTMLElement[]) {
      card.dataset.question = String(id)
      tests.append(card)
    }
    if (atHand === again.id) atHand = id
    toChange = again.toChange
    again.entry.remove()
  }
  again = null
  entry.append(asked, body, figures, tests, working, ending)
  log.append(entry)
  const leftOut = new Set<LeftOut>()
  let list: HTMLUListElement | null = null
  let line: HTMLElement | null = null

  /** Every figure once, in the order used, though each tool call gives the same one a new number. */
  const listFigure = (fact: Fact) => {
    const same = JSON.stringify([fact.ticker, factName(fact), fact.value, factValue(fact)])
    if (listed.has(same)) return
    listed.add(same)
    const item = element('li')
    item.append(factRow(fact))
    figures.append(item)
  }
  const say = (text: string) => void ending.append(element('p', 'note', text))
  /** On the question that prepared a test the frame alone speaks: nothing the AI writes there is drawn. */
  const sayReady = () => {
    if (atHand !== id) return
    body.replaceChildren(...[
      tests.childElementCount > 1 ? ANSWER.readyMany : ANSWER.ready,
      ...new Set(toChange.map((text) => `${ANSWER.other} ${text}`)),
    ].map((text) => element('p', '', text)))
  }
  const restart = () => {
    body.replaceChildren()
    figures.replaceChildren()
    listed.clear()
    leftOut.clear()
    list = line = null
    outside.remove()
    sayReady()
  }
  /** Takes the question away; a test it prepared stays, under its question. */
  const drop = () => {
    if (!tests.hasChildNodes()) return entry.remove()
    restart()
    ending.replaceChildren()
  }
  const offerAgain = () => button('pill', BUTTONS.again, () => {
    drop()
    if (entry.isConnected) again = { id, question, entry, tests, toChange }
    send({ type: 'ask_again', question: id })
  })
  const add = (piece: Piece) => {
    if (atHand === id) return
    if (typeof piece === 'string') {
      leftOut.add(piece)
      return
    }
    // Beside a test, whatever the AI says could be taken for its result: the line says that it is not.
    if (atHand || toChange.length) body.before(outside)
    if (piece.block === 'paragraph') list = null
    if (piece.starts || !line) {
      if (piece.block === 'item') {
        if (!list) {
          body.append((list = element('ul')))
          list.dir = 'auto'
        }
        list.append((line = element('li')))
      } else {
        body.append((line = element('p')))
        line.dir = 'auto'
      }
    } else line.append(' ')
    line.append(...piece.parts.map(draw))
    for (const part of piece.parts) if ('fact' in part) listFigure(part.fact)
  }
  return {
    add,
    restart,
    /** A prepared test stays with its answer through the turns after it. One prepared again moves here. */
    addTest(test: LabTest) {
      log.querySelector(`[data-test="${test.id}"]`)?.remove()
      tests.append(testCard(test, { question: id, roomy: !band.hidden, open: () => send({ type: 'open_test', testId: test.id }) }))
      markCurrent(log)
      atHand = id
      sayReady()
    },
    /** Another try at the tests of this question replaces what the one before had to change. */
    tryAgain: () => { toChange = [] },
    addToChange(text: string) {
      toChange.push(text)
      sayReady()
    },
    answered: () => body.hasChildNodes() || tests.hasChildNodes(),
    empty: () => !body.hasChildNodes() && !tests.hasChildNodes() && !leftOut.size,
    say,
    /** Says why there is no answer, with what can be done about it in one button. */
    sayProblem(problem: keyof typeof PROBLEMS) {
      const why = element('p', 'problem', PROBLEMS[problem].replace('{amount}', dollars(dailyLimit())))
      ending.append(why)
      if (PASSING.has(problem)) ending.append(offerAgain())
      if (problem === 'day') {
        const change = button('pill', BUTTONS.daily, () => {
          go('settings')
          // The settings are read from their top once the frame has its new height.
          daily.focus({ preventScroll: true })
        })
        ending.append(change)
        goOn = () => {
          goOn = null
          why.remove()
          change.replaceWith(offerAgain())
          passOver = drop
        }
      }
      const place = AT_OPENROUTER[problem]
      if (!place) return
      const [name, id] = place
      const there = button('pill', name, () => {
        send({ type: 'open_help', id })
        const again = offerAgain()
        there.replaceWith(again)
        again.focus()
      })
      ending.append(there)
    },
    /** Says what the reader does not see of the answer, and why. */
    sayLeftOut() {
      const had = [leftOut.has('numbers') && ANSWER.numbers, leftOut.has('links') && ANSWER.code].filter(Boolean).join(' and ')
      if (had) say(`${body.hasChildNodes() ? ANSWER.part : ANSWER.whole} was left out: it had ${had}.`)
      if (leftOut.has('length')) say(ANSWER.tooLong)
    },
    end: () => working.remove(),
    drop,
  }
}

/** Sends a message that the page answers, and waits for that answer. */
function request<T extends 'tool_result' | 'moved'>(message: Extract<FrameMessage, { callId: string }>, signal: AbortSignal) {
  return new Promise<Extract<PageMessage, { type: T }>>((resolve, reject) => {
    const abort = () => {
      waiting.delete(message.callId)
      reject(signal.reason)
    }
    signal.addEventListener('abort', abort, { once: true })
    waiting.set(message.callId, (answer) => {
      signal.removeEventListener('abort', abort)
      waiting.delete(message.callId)
      resolve(answer as Extract<PageMessage, { type: T }>)
    })
    send(message)
  })
}

/** Goes on only while the key may spend more, by what OpenRouter says of it and the daily limit now. */
async function maySpend(now: Held, signal: AbortSignal) {
  const { left, today } = await look(now, signal).catch((error) => {
    throw signal.aborted || (error instanceof ProviderError && error.problem === 'key') ? error : new HeldBack('unread')
  })
  if (today >= dailyLimit()) throw new HeldBack('day')
  if (left !== null && left <= 0) throw new HeldBack('spent')
}

const ASKED = 'asked'
/** When each question of the last minute was asked, in any tab. */
let asked: number[] = []

/** Counts a question of this browser. */
function countQuestion() {
  try { asked = JSON.parse(localStorage.getItem(ASKED) ?? '[]') } catch { /* This frame's own. */ }
  const now = Date.now()
  asked = asked.filter((time) => time <= now && now - time < MINUTE)
  if (asked.length >= MAX_A_MINUTE) throw new HeldBack('often')
  asked.push(now)
  try { localStorage.setItem(ASKED, JSON.stringify(asked)) } catch { /* This frame's own. */ }
}

async function ask(id: number, question: string) {
  const now = held
  if (!page || !now || looksLikeKey(question)) return send({ type: 'done', question: id, outcome: 'failed' })
  if (view !== 'talk') go('talk')
  follows = latest
  dropPills()
  if (Date.now() >= now.until) {
    ended()
    return send({ type: 'done', question: id, outcome: 'failed' })
  }
  running?.abort('page' satisfies StopReason)
  const { context, destinations } = page
  // What each tool is comes from this frame: the page only says which are open.
  const open = new Set(page.tools)
  const tools = (TOOLS as ChatTool[]).filter(({ name }) => open.has(name))
  const stop = (running = new AbortController())
  const timer = setTimeout(() => stop.abort('time' satisfies StopReason), TIME_LIMIT)
  let moved = false
  /** The turn of the AI, and the last one that asked for tests. */
  let turn = 0
  let triedIn = 0
  let outcome: Outcome = 'failed'
  const answer = answerView(question, id)
  /** The counts the Lab's tools state for this question. */
  const stated = new Set<string>()
  const names = () => [context.name, context.short, ...stocks]
  let reader = new AnswerReader(facts, names, stated)
  try {
    // One question of this browser at a time: what it spends is known before the next.
    conversation = await alone('question', () => {
      countQuestion()
      return runQuestion({
        messages: conversation,
        question,
        context,
        tools,
        destinations,
        signal: stop.signal,
        chat: async (turn) => {
          await maySpend(now, turn.signal)
          return streamChat(now.key, model.value, turn)
        },
        onTurn: () => {
          turn++
          reader = new AnswerReader(facts, names, stated)
          answer.restart()
        },
        onText: (text) => reader.push(text).forEach(answer.add),
        callTool: async (name, input) => {
          const reply = await request<'tool_result'>({ type: 'call_tool', question: id, callId: `c${++calls}`, name, arguments: input }, stop.signal)
          if (reply.error !== null) return failed(reply.error)
          for (const fact of reply.facts) facts.set(fact.id, fact)
          const { test, toChange } = reply
          if (test || toChange) {
            if (triedIn !== turn) answer.tryAgain()
            triedIn = turn
          }
          if (test) {
            answer.addTest(test)
            for (const stock of test.stocks) stocks.add(stock)
          }
          if (toChange) answer.addToChange(toChange)
          for (const count of reply.counts) stated.add(count)
          const result = JSON.stringify(reply.result)
          return test ? { ready: result } : result
        },
        onTest: (kept) => { conversation = kept },
        goTo: async (destination) => {
          const { status } = await request<'moved'>({ type: 'go_to', question: id, callId: `c${++calls}`, destination }, stop.signal)
          moved = status === 'done' || status === 'already_visible'
          return status
        },
      })
    }, stop.signal)
    reader.end().forEach(answer.add)
    if (answer.answered() || (moved && answer.empty())) outcome = 'answered'
    if (answer.empty()) answer.say(moved ? ANSWER.moved : ANSWER.none)
  } catch (error) {
    const why = stop.signal.reason as StopReason | undefined
    if (why === 'page') answer.drop()
    else if (why) answer.say(ENDED[why].replace('{noun}', context.noun))
    else {
      const problem = error instanceof ProviderError || error instanceof HeldBack ? error.problem : 'failed'
      if (problem === 'key') {
        answer.drop()
        ended()
      } else {
        answer.sayProblem(problem)
        if (PASSING.has(problem) || problem === 'day' || AT_OPENROUTER[problem]) outcome = 'again'
      }
    }
    if (why === 'reader') outcome = 'stopped'
  } finally {
    clearTimeout(timer)
    answer.end()
    answer.sayLeftOut()
    if (running === stop) running = null
    send({ type: 'done', question: id, outcome })
  }
}

/** Asking again is offered for the last question alone. */
function dropPills() {
  passOver?.()
  goOn = passOver = null
  log.querySelectorAll('.pill').forEach((pill) => pill.remove())
}

/** Another subject starts with no facts and no conversation; a line parts the answers before it. */
function show(next: ChatPage & { band: boolean }) {
  if (page && page.context.subject !== next.context.subject) {
    conversation = []
    facts.clear()
    dropPills()
    stocks.clear()
    atHand = 0
    if (log.lastElementChild !== divider) log.append((divider = element('p', 'subject')))
  }
  page = next
  document.documentElement.dataset.theme = next.theme
  band.hidden = !next.band
  const { name, short, noun } = next.context
  lead.textContent = CONNECT.lead.replace('{noun}', noun)
  if (divider) divider.textContent = `${ANSWER.nowOn} ${name && name !== short ? `${name} (${short})` : short}`
  nameCompanies(log)
}

function receive(event: MessageEvent) {
  const message = parsePageMessage(event.data)
  if (!message) return
  if (message.type === 'context') show(message)
  else if (message.type === 'open') void reopen(message.box)
  else if (message.type === 'forget') void forgetKey()
  else if (message.type === 'show') {
    if (held) go(message.view)
  } else if (message.type === 'ask') void ask(message.question, message.text)
  else if (message.type === 'stop') running?.abort(message.why)
  else if (message.type === 'oauth_code') void finishLogin(message)
  else waiting.get(message.callId)?.(message)
}

/** Takes the one port this frame accepts, from the site's page around it, in a version of the messages it knows. */
function takePort(event: MessageEvent) {
  if (event.source !== parent || event.origin !== SITE_ORIGIN || event.ports.length !== 1) return
  if (!FRAME_VERSIONS.includes(parsePort(event.data) ?? 0)) return
  removeEventListener('message', takePort)
  port = event.ports[0]
  port.onmessage = receive
  new MutationObserver(fit).observe(root, { attributes: true, characterData: true, childList: true, subtree: true })
  const resized = new ResizeObserver(fit)
  for (const part of [root, ...parts]) resized.observe(part)
}

function end(): number {
  return log.scrollHeight - log.clientHeight
}
/** The end, or the start of the last question when what follows it does not fit; further on when it prepared a test whose button would not show. */
function latest() {
  const { lastElementChild: last } = log
  const above = last ? last.getBoundingClientRect().top - log.getBoundingClientRect().top - parseFloat(getComputedStyle(log).paddingTop) : 0
  return Math.min(end(), log.scrollTop + Math.max(above, last ? toButton(log, last) : 0))
}
const showMore = () => {
  for (const part of parts) part.toggleAttribute('data-more', part.scrollHeight - part.clientHeight - part.scrollTop > 8)
  log.toggleAttribute('data-follows', follows !== null)
  holdButtons(log)
}
/** The place the conversation is at, or has come nearer to and all but reached: a step away leaves it, however small. */
const whereabouts = () => [latest, end].find((place) => {
  const left = Math.abs(place() - log.scrollTop)
  return left <= 1 || (left < 24 && left < Math.abs(place() - put))
}) ?? null

/** Keeps the last question and its answer in view for a reader who is there, and asks for the height that cuts nothing. */
function fit() {
  // Out of sight, nothing has a size.
  if (!root.clientHeight) return
  follows ??= whereabouts()
  if (follows) {
    log.scrollTop = follows()
    put = log.scrollTop
  }
  showMore()
  const height = parts.reduce((sum, part) => sum + part.scrollHeight, 0)
  if (height !== sentHeight) send({ type: 'resize', height: (sentHeight = height) })
}

if (parent !== self) {
  root.append(...parts)
  document.body.replaceChildren(root)
  addEventListener('message', takePort)
  forgotten.onmessage = ({ data }: MessageEvent<string | null>) => {
    if (data) void forgetSecret(data)
    forgot(false)
  }
  dailyChanged.onmessage = showDaily
  addEventListener('keydown', ({ key }) => {
    if (key !== 'Escape') return
    if (view === 'settings') go('talk')
    else send({ type: 'escape' })
  })
  parent.postMessage(readyMessage(), SITE_ORIGIN)
}
