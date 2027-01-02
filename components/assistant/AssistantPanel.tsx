'use client'

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { flushSync } from 'react-dom'
import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useAuth } from '@clerk/nextjs'
import { RotateCcw } from 'lucide-react'
import { headerMenuOpen } from '@/components/header-menu/menu-open-signal'
import { ROOM_FROM } from '@/components/page-room/room-from'
import { useThemeInForce } from '@/components/theme/useThemeChoice'
import { buttonClass } from '@/components/ui/Button'
import StatePrompt from '@/components/ui/StatePrompt'
import { leaveIfAccountCloses } from '@/lib/account/closing'
import { OPENROUTER_KEYS } from '@/lib/assistant/connection'
import { OPENROUTER_COPY, keyGoesOn } from '@/lib/assistant/openrouter'
import { ASSISTANT_COPY as COPY } from '@/lib/assistant-copy'
import { cn } from '@/lib/utils'
import { AskField, ChoiceList, type Choices } from './AskField'
import styles from './AssistantPanel.module.css'
import { MAX_QUESTION, looksLikeKey, type MoveStatus } from './frame/protocol'
import { keepQuestion, takeQuestion } from './kept-question'
import type { PageNow } from './pages'
import { PanelHead } from './PanelHead'
import { PanelStart, QuestionPills } from './Pills'
import { isOpening, placeName } from './place'
import { ShowingRow } from './ShowingRow'
import { SignInStep } from './SignInStep'
import { Star, TwoStars } from './Star'
import { useChat } from './useChat'
import { usePage } from './usePage'
import { usePlace } from './usePlace'
import { useRoom } from './useRoom'
import { useKeyboardFit, useModal, useSheetDrag } from './useSheet'

const MOST_NEXT = 2

/** Where the reader is, as an address: the page and the section. */
const spot = () => `${window.location.pathname}${window.location.hash}`

/** `chat` is the address of the conversation's frame, or null for a panel without questions. */
type Props = { chat: string | null }
type View = 'closed' | 'open' | 'bar'

/** Everything the panel holds belongs to one reader: it starts again when another takes the session. */
export default function AssistantPanel(props: Props) {
  const { userId = null } = useAuth()
  const [reader, setReader] = useState({ userId, turn: 0 })
  if (userId !== reader.userId) setReader({ userId, turn: reader.userId ? reader.turn + 1 : reader.turn })
  const { page, shown } = usePage()
  return page && <Panel key={reader.turn} {...props} page={page} shown={shown} />
}

/**
 * The page's assistant: places to go to, and questions for the reader's own AI once
 * they have connected it, which one browser does once. On a wide window the page makes room for it; on others it is a sheet,
 * which leaves a bar when the reader goes somewhere. Closing it and leaving the pages
 * that have it only hide it, so the conversation's frame stays where it was put.
 */
function Panel({ chat: origin, page, shown }: Props & { page: PageNow; shown: boolean }) {
  const withChat = origin !== null
  const pathname = usePathname() ?? ''
  const router = useRouter()
  const search = useSearchParams()
  const theme = useThemeInForce() ?? 'light'
  const [chosenView, setView] = useState<View>('closed')
  const [query, setQuery] = useState('')
  /** The mark the reader moved in the list, for the text it was moved under. */
  const [marked, setMarked] = useState({ text: '', index: -1 })
  const [note, setNote] = useState('')
  const [status, setStatus] = useState('')
  /** The last question sent or chosen; while it `rests` in the field, the field's text is not being typed. */
  const [question, setQuestion] = useState('')
  const [rests, setRests] = useState(false)
  /** The questions this conversation holds. */
  const [asked, setAsked] = useState<string[]>([])
  /** The reader left the connect step without connecting. */
  const [leftConnect, setLeftConnect] = useState(false)
  /** A signed-out reader asked. */
  const [signingIn, setSigningIn] = useState(false)
  const [inField, setInField] = useState(false)
  /** The focus is in what the list would cover. */
  const [inBody, setInBody] = useState(false)
  const field = useRef<HTMLInputElement>(null)
  const body = useRef<HTMLDivElement>(null)
  const next = useRef<HTMLDivElement>(null)
  const openButton = useRef<HTMLButtonElement>(null)
  const frame = useRef<HTMLDivElement>(null)
  const root = useRef<HTMLElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const bar = useRef<HTMLDivElement>(null)
  const askedAt = useRef('')

  if (!shown && chosenView !== 'closed') setView('closed')

  /** The sheet is a bar before anything of the page takes the focus. */
  const fold = useCallback(() => {
    if (!window.matchMedia(ROOM_FROM).matches) flushSync(() => setView((now) => (now === 'open' ? 'bar' : now)))
  }, [])
  const { wide, move } = useRoom(chosenView === 'open')
  const { place, canGoBack, jump, goBack, stay } = usePlace({
    pathname, marked: chosenView === 'open' || (chosenView === 'bar' && !wide), onArrive: fold, words: { field, setNote, setQuery, setStatus },
  })
  const view = chosenView === 'bar' && (!place || wide) ? 'closed' : chosenView
  useKeyboardFit(root, view === 'open')

  // The page takes the focus back from what is put away: the conversation's frame would hear its keys otherwise.
  useLayoutEffect(() => {
    const held = document.activeElement
    if (held instanceof HTMLElement && root.current?.contains(held) && held.closest('[inert]')) held.blur()
  }, [view])

  const inPanel = () => document.activeElement === document.body || root.current?.contains(document.activeElement)
  const focusField = useCallback(() => field.current?.focus({ preventScroll: true }), [])
  /**
   * The field takes the focus, or the conversation's own step where there is no field. On a touch
   * screen the panel does, unless the reader is in the field: its keyboard would cover what opened.
   */
  const focusPanel = useCallback(() => {
    if (!field.current?.checkVisibility()) {
      const conversation = frame.current?.querySelector('iframe')
      // Focus already inside the frame stays on the control that has it.
      if (document.activeElement !== conversation) conversation?.focus({ preventScroll: true })
    }
    else if (!window.matchMedia('(pointer: coarse)').matches) focusField()
    else if (document.activeElement !== field.current) panel.current?.focus({ preventScroll: true })
  }, [focusField])
  const open = useCallback((animate = true) => move(true, () => {
    flushSync(() => setView('open'))
    focusPanel()
  }, animate), [move, focusPanel])
  const close = useCallback(() => move(false, () => {
    flushSync(() => setView('closed'))
    openButton.current?.focus({ preventScroll: true })
  }), [move])
  const drag = useSheetDrag(panel, close)

  /** The AI moves the page only in front of the reader, from where they asked. */
  const goTo = useCallback(async (id: string): Promise<MoveStatus> => {
    const destination = page.places.find((place) => place.id === id)
    if (!destination) return 'not_on_this_page'
    const seen = root.current?.dataset.view !== 'closed' && [panel, bar].some(({ current }) => current && getComputedStyle(current).visibility === 'visible')
    return seen && spot() === askedAt.current ? jump(destination, { byAi: true, answering: true }) : 'cancelled'
  }, [page, jump])
  /** The link goes the way of one opened in the browser: into this tab's storage, never into the address. */
  const openTest = useCallback(async (link: string) => {
    try {
      const { ARRIVAL_PATH, WAITING_KEY } = await import('@/lib/model-lab/draft-link')
      sessionStorage.setItem(WAITING_KEY, JSON.stringify({ link, at: Date.now() }))
      router.push(ARRIVAL_PATH)
    } catch {
      // This document could not hand it over: a new one takes it from its own address.
      window.location.assign(new URL(`/lab/new/money#${link}`, window.location.origin))
    }
  }, [router])
  const chat = useChat({
    origin,
    container: frame,
    page: { context: page.context, theme, destinations: page.places },
    goTo,
    openTest,
    onUnanswered: (text, stands) => {
      if (stands !== 'conversation') setAsked((now) => now.filter((other) => other !== text))
      // The question stays where it was asked, over the reason; it returns to the field with that closed.
      if (stands === 'page') return setQuery((now) => (now.trim() === text ? '' : now))
      setRests(true)
      setQuery((now) => now || text)
    },
    onLeft: (here) => {
      setAsked([])
      // The focus is in the frame, which goes with the key.
      if (here && inPanel()) focusField()
    },
    onShortLived: () => setNote(COPY.shortLived),
    onAgain: (text) => void ask(text),
    // A header menu over the page is the first to close; it hears this window's keys alone.
    onEscape: () => { if (headerMenuOpen()) window.dispatchEvent(new globalThis.KeyboardEvent('keydown', { key: 'Escape' })); else leave() },
  })
  const connected = chat.state?.connected ?? false
  const { returning, start } = chat
  // A browser that is connected already opens the conversation with the panel.
  useEffect(() => { if (view === 'open' && returning) start() }, [view, returning, start])
  if (connected && leftConnect) setLeftConnect(false)
  const busy = chat.waiting || (chat.state?.busy ?? false)
  if (chat.signedIn && signingIn) setSigningIn(false)
  const step = signingIn ? 'sign-in' : chat.view === 'settings' || (chat.view === 'connect' && !leftConnect) ? chat.view : null
  const talking = !step && chat.view === 'talk' && (asked.length > 0 || chat.state?.tests === true)

  const typed = query.trim()
  // The question that waits to be sent, or came back without an answer; what is written after it is another text.
  const held = typed !== '' && typed === question && (chat.waiting || rests)
  const typing = typed !== '' && !held
  const tooLong = typed.length > MAX_QUESTION
  const canAsk = withChat && typed !== '' && !tooLong
  const { places, first } = useMemo(() => {
    if (!typed || tooLong) return { places: [], first: -1 }
    if (held) return { places: [], first: canAsk ? 0 : -1 }
    const named = page.named(typed)
    const found = page.find(typed)
    const places = named ? [named, ...found.filter((destination) => destination !== named)] : found
    // With an AI connected, a text that is not the name of a section is a question.
    if (connected && !named) return { places, first: places.length }
    return { places, first: places.length || canAsk ? 0 : -1 }
  }, [typed, tooLong, held, canAsk, connected, page])
  const count = places.length + (canAsk ? 1 : 0)
  const choices: Choices = {
    places, canAsk, listed: typing && count > 0 && !inBody,
    active: marked.text === typed && marked.index >= 0 && marked.index < count ? marked.index : first,
  }
  const offer = useMemo(() => page.offer(place?.destination ?? null), [page, place?.destination])
  const nextQuestions = talking && !busy && !chat.problem && chat.state?.outcome === 'answered'
    ? offer.questions.filter((text) => !asked.includes(text)).slice(0, MOST_NEXT) : []
  // The connect step and the settings have the panel to themselves, except from a reader who is writing.
  const hasFoot = !step || (step !== 'settings' && (typing || inField))

  // The conversation's frame takes the focus with its first step, and the field once a step is over.
  const ready = chat.state?.ready ?? false
  useEffect(() => {
    if (ready && document.activeElement !== field.current && inPanel()) focusPanel()
  }, [ready, focusPanel])
  const inStep = step !== null
  const wasInStep = useRef(false)
  useEffect(() => {
    if (wasInStep.current && !inStep && inPanel()) focusField()
    wasInStep.current = inStep
  }, [inStep, focusField])
  // The button that opens the settings goes away with them.
  const inSettings = step === 'settings'
  useEffect(() => {
    if (inSettings && inPanel()) focusPanel()
  }, [inSettings, focusPanel])

  // The next questions are offered only under a conversation that is whole above them.
  const height = chat.state?.height ?? 0
  const hasNext = nextQuestions.length > 0
  const [nextFits, setNextFits] = useState(false)
  useLayoutEffect(() => {
    const [holder, offered] = [body.current, next.current]
    if (!hasNext || !holder || !offered) return
    const fit = () => setNextFits(holder.clientHeight - frame.current!.offsetTop - offered.offsetHeight >= height)
    const sizes = new ResizeObserver(fit)
    sizes.observe(holder)
    sizes.observe(offered)
    fit()
    return () => sizes.disconnect()
  }, [hasNext, height])

  // Focus that goes into the frame is told to this window only as a loss of its own.
  useEffect(() => {
    const look = () => setTimeout(() => setInBody(body.current?.contains(document.activeElement) ?? false))
    document.addEventListener('focusin', look)
    window.addEventListener('blur', look)
    return () => {
      document.removeEventListener('focusin', look)
      window.removeEventListener('blur', look)
    }
  }, [])

  // An address that asks for the assistant opens it once.
  useEffect(() => {
    const url = new URL(window.location.href)
    if (!shown || url.searchParams.get('assistant') !== 'open') return
    url.searchParams.delete('assistant')
    window.history.replaceState(window.history.state, '', url)
    const kept = takeQuestion()
    requestAnimationFrame(() => {
      if (kept) {
        setQuestion(kept)
        setRests(true)
        setQuery(kept)
      }
      open(false)
    })
  }, [shown, pathname, open])

  function openConnect() {
    setLeftConnect(false)
    if (ready) requestAnimationFrame(focusPanel)
    else if (!chat.opening) {
      start()
      // Before the reader authorizes a key that their account could not use.
      if (!returning) void leaveIfAccountCloses()
    }
  }

  async function ask(text: string) {
    askedAt.current = spot()
    stay()
    setQuestion(text)
    setRests(false)
    setNote('')
    setStatus('')
    focusPanel()
    const outcome = await chat.ask(text)
    if (outcome === 'looks_like_key') setNote(COPY.keyInField)
    if (outcome === 'not_connected') setRests(true)
    if (outcome !== 'sent') return
    setAsked((now) => [...now, text])
    // Only the text that was sent leaves the field.
    if (field.current?.value.trim() === text) setQuery('')
  }

  /** Asks, or keeps the question in the field while the reader signs in or connects their AI: they send it themselves. */
  function submit(text: string) {
    if (busy) return
    setQuery((now) => now || text)
    if (connected || returning || looksLikeKey(text)) return void ask(text)
    setQuestion(text)
    setRests(true)
    setNote('')
    if (chat.signedIn) openConnect()
    else setSigningIn(true)
  }

  function choose(index: number) {
    const destination = places[index]
    if (!destination) return canAsk ? submit(typed) : undefined
    setQuery('')
    void jump(destination, { byAi: false, answering: busy, text: query })
  }

  function leaveStep() {
    if (step === 'sign-in') setSigningIn(false)
    else if (step === 'settings') chat.show('talk')
    else setLeftConnect(true)
  }

  /** Escape: what is typed goes first, then the step on view, then the panel. */
  function leave() {
    if (view === 'closed') return
    if (view === 'open' && query && (!step || (typing && hasFoot))) { setQuery(''); chat.clearProblem() }
    else if (view === 'open' && step) leaveStep()
    else close()
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key !== 'Escape' || view === 'closed' || headerMenuOpen()) return
    event.stopPropagation()
    leave()
  }

  function returnToPage() {
    if (view === 'bar') close()
    else focusPanel()
    void goBack()
  }

  const label = withChat ? COPY.open.ask : COPY.open.find
  const outcome = chat.state?.outcome
  const { problem } = chat
  const barLine = !place ? null
    : place.missing ?? (isOpening(place) ? `${COPY.opening}…` : place.answering && (busy || outcome) ? (busy ? COPY.answering : COPY.outcome[outcome!]) : place.destination.part)
  // Once there is something of the page to read beside it, the sheet is lower and leaves the page alone.
  const beside = asked.length > 0 || place?.state === 'there'
  const about = (subject: string) => COPY.field.first.replace('{subject}', subject)
  const rest = !withChat ? COPY.field.find : asked.length ? COPY.field.next : null
  const placeholder = { long: rest ?? about(page.ask.long), short: rest ?? about(page.ask.short) }
  const modal = view === 'open' && !wide && !beside
  useModal(root, modal)

  /** Closing what went wrong gives the question back, to be sent or changed. */
  function closeProblem() {
    chat.clearProblem()
    setRests(true)
    setQuery((now) => now || question)
    focusPanel()
  }

  function signInHref() {
    const back = new URLSearchParams(search)
    back.set('assistant', 'open')
    return `/sign-in?redirect_url=${encodeURIComponent(`${pathname}?${back}${window.location.hash}`)}`
  }

  return (
    <aside
      ref={root}
      className={styles.root}
      aria-label={label}
      data-assistant=""
      data-view={view}
      data-beside={beside || undefined}
      data-step={step !== null || undefined}
      data-shown={shown || undefined}
      data-analytics-ignore=""
      data-lenis-prevent=""
      onKeyDown={onKeyDown}
    >
      <button ref={openButton} type="button" className={styles.launch} aria-label={label} aria-expanded={view === 'open'} onClick={() => open()}>
        <TwoStars size={28} />
      </button>
      <div className={styles.scrim} aria-hidden="true" data-swipe-ignore="" data-assistant-scrim="" onClick={close} />

      <div ref={panel} tabIndex={-1} role={modal ? 'dialog' : undefined} aria-modal={modal || undefined} aria-label={modal ? label : undefined} className={styles.panel} data-typing={typing || undefined} inert={view !== 'open'} data-swipe-ignore="" data-assistant-panel="" data-page-room-column="">
        <PanelHead title={withChat ? COPY.title.ask : COPY.title.find} where={page.where} onLeaveStep={step && leaveStep} onClose={close} drag={drag} />
        <div ref={body} className={styles.body}>
          {place && place.state !== 'late' && !step ? <ShowingRow place={place} onBack={canGoBack ? returnToPage : null} /> : null}
          {step === 'sign-in' ? <SignInStep noun={page.context.noun} href={signInHref()} onLeave={() => keepQuestion(question)} /> : null}
          {chat.left && !step ? (
            <p className={styles.left} role="status">
              {COPY.left} {keyGoesOn(chat.left.worksUntil)}{' '}
              <a href={OPENROUTER_KEYS} target="_blank" rel="noopener noreferrer">{OPENROUTER_COPY.keys}</a>
            </p>
          ) : null}
          {!step && !talking && !problem ? (
            <PanelStart band={!place} places={offer.places} questions={withChat ? offer.questions : []} onAsk={submit}
              onGo={(destination, name) => void jump(destination, { byAi: false, answering: busy, name })} />
          ) : null}
          <div ref={frame} className={styles.frame} data-on={(step && step !== 'sign-in') || talking ? '' : undefined} />
          <div className={styles.unanswered} hidden={!problem || step !== null}>
            <p className={styles.question} dir="auto">{question}</p>
            <div role="alert">
              {problem ? <StatePrompt
                id={problem.id}
                compact
                params={problem.id === 'assistant.limit' ? { wait: problem.wait } : undefined}
                actions={(copy) => {
                  const look = cn(buttonClass({ variant: 'secondary', size: 'sm' }), 'gap-2')
                  if (problem.id === 'assistant.signed-out') return <Link prefetch={false} className={look} href={signInHref()} onClick={() => keepQuestion(question)}>{copy.primary}</Link>
                  if (problem.id === 'assistant.failed') return <button type="button" className={look} onClick={() => void ask(question)}><RotateCcw size={14} aria-hidden="true" />{copy.primary}</button>
                  return <button type="button" className={look} onClick={closeProblem}>{copy.primary}</button>
                }}
              /> : null}
            </div>
          </div>
          {hasNext ? <div ref={next} className={styles.next} data-out={nextFits ? undefined : ''} data-covered={typed ? '' : undefined}><QuestionPills questions={nextQuestions} onAsk={submit} /></div> : null}
          {choices.listed ? <ChoiceList choices={choices} onChoose={choose} /> : null}
        </div>

        <footer className={styles.foot} hidden={!hasFoot}>
          {note ? <p className={styles.note} role="alert">{note}</p>
            : tooLong ? <p className={styles.note} role="alert">{COPY.tooLong}</p>
            : typing && !count ? <p className={styles.note}>{COPY.noMatch}</p>
            : chat.waiting ? <p className={styles.note} aria-hidden="true">{COPY.working}</p> : null}
          <AskField
            field={field}
            label={label}
            placeholder={placeholder}
            value={query}
            choices={choices}
            busy={busy}
            onChange={(value) => { setQuery(value); setNote(''); if (!value) chat.clearProblem() }}
            onChoose={choose}
            onMark={(index) => setMarked({ text: typed, index })}
            onStop={() => { chat.stop(); focusPanel() }}
            onFocus={() => setInField(true)}
            onBlur={() => setInField(false)}
          />
          {step ? null : <div className={styles.fine}>
            {!withChat ? <p>{COPY.findLine}</p> : connected ? (
              <>
                <p>{COPY.yourAi}</p>
                <button type="button" className={styles.settings} onClick={() => chat.show('settings')}>{COPY.settings}</button>
              </>
            ) : (
              <>
                {chat.failure ? <p key="failed" role="alert">{COPY.connectFailed[chat.failure]}</p> : <p>{!chat.signedIn ? COPY.signInLine : returning ? COPY.yourAi : chat.over ? COPY.endedLine : COPY.connectLine}</p>}
                {chat.failure === 'version' ? <button type="button" className={styles.connect} onClick={() => window.location.reload()}>{COPY.reload}</button>
                  : chat.signedIn ? <button type="button" className={styles.connect} aria-disabled={chat.opening} onClick={openConnect}>{chat.opening ? COPY.connecting : chat.failure && returning ? COPY.again : COPY.connect}</button>
                    : <Link prefetch={false} className={styles.connect} href={signInHref()} onClick={() => keepQuestion(looksLikeKey(typed) ? '' : typed)}>{COPY.signIn}</Link>}
              </>
            )}
          </div>}
        </footer>
      </div>

      <div ref={bar} className={styles.bar} inert={view !== 'bar'} data-swipe-ignore="" data-assistant-bar="">
        {place ? (
          <>
            <button type="button" className={styles.reopen} aria-label={`${label}. ${placeName(place.destination)}`} onClick={() => open()}>
              <Star size={18} />
              <span>
                <strong>{place.destination.label}</strong>
                <small>{barLine}</small>
              </span>
            </button>
            {canGoBack ? <button type="button" className={styles.action} onClick={returnToPage}>{COPY.back}</button> : null}
          </>
        ) : null}
      </div>
      <p role="status" className="sr-only">{chat.waiting ? COPY.working : status}</p>
    </aside>
  )
}
