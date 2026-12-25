'use client'

import { createContext, useContext, useEffect, useId, useRef, useState, type ReactNode, type RefObject } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { buttonClass } from '@/components/ui/Button'
import { bringBack, deleteThing, type Done, type LabKind, type RemovalProblem, type WayBack } from '@/lib/model-lab/removals'
import { cn } from '@/lib/utils'

/** `at`: the address that says it. `late`: the answer found the reader on another page, whose focus is theirs. */
type Said = Readonly<{ at: string; text: string; back: WayBack | null; late: boolean }>

/** Both answer why it did not happen, or null once it did. */
type Removals = Readonly<{
  /** Deletes a thing and leaves for `after`, never back to its own page. */
  remove(kind: LabKind, id: string, after: string): Promise<RemovalProblem | null>
  /** Brings a thing back and leads to it. */
  restore(way: WayBack): Promise<RemovalProblem | null>
}>

const Context = createContext<Removals | null>(null)

export function useRemovals(): Removals {
  const removals = useContext(Context)
  if (!removals) throw new Error('useRemovals needs RemovalNotice above it')
  return removals
}

/**
 * What was just deleted or brought back, said once above the page the reader lands on. The Lab's
 * layout holds it, because it stays while the pages change; it goes when the reader moves on.
 */
export default function RemovalNotice({ children }: { children: ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const [path, setPath] = useState(pathname)
  const [said, setSaid] = useState<readonly Said[]>([])
  if (path !== pathname) {
    setPath(pathname)
    setSaid(said.filter(({ at }) => at === pathname))
  }
  const shown = said.find(({ at }) => at === pathname)
  const textId = useId()
  const undoRef = useRef<HTMLButtonElement>(null)
  const textRef = useRef<HTMLSpanElement>(null)

  // What the reader pressed left with its page, or with its last use here.
  useEffect(() => {
    if (shown && !shown.late) (shown.back ? undoRef : textRef).current?.focus()
  }, [shown])

  /** The reader is led `to` it only from the page of the press; one who left that page stays where they are, and is told there. */
  async function act(kind: LabKind, ask: Promise<Done | RemovalProblem>, how: 'push' | 'replace', to: string): Promise<RemovalProblem | null> {
    const from = window.location.pathname
    const answer = await ask
    const here = window.location.pathname
    const late = here !== from
    const at = late ? here : to
    const done = answer.state === 'done'
    // What this page says stays until the next one is there. A problem is said by the control pressed, if it is still there.
    if (done || late) setSaid((now) => [...now.filter((each) => each.at !== at), { at, late, text: answer.text, back: done && answer.request ? { request: answer.request, kind, href: from } : null }])
    if (!done) return answer
    if (!late) router[how](to)
    router.refresh()
    return null
  }

  const removals: Removals = {
    remove: (kind, id, after) => act(kind, deleteThing(kind, id, fetch), 'replace', after),
    restore: (way) => act(way.kind, bringBack(way, fetch), 'push', way.href),
  }

  /** Undo did not go through: its place says why, and keeps the button only if pressing again can help. */
  function explain({ state, text }: RemovalProblem) {
    setSaid((now) => now.map((each) => (each.at === pathname ? { ...each, text, back: state === 'refused' ? null : each.back, late: false } : each)))
    if (state === 'refused') router.refresh()
  }

  return (
    <Context value={removals}>
      <div className={shown ? 'relative z-10 mb-4 flex min-h-14 flex-wrap items-center gap-x-4 gap-y-1 rounded-md border border-[var(--line)] bg-[var(--surface)] px-4 py-1.5 md:mb-6' : 'mb-0'} data-removal-notice={shown ? '' : undefined}>
        <p role="status" className="text-body-sm text-content-primary">
          {shown ? <span ref={textRef} id={textId} tabIndex={-1} className="focus:outline-none">{shown.text}</span> : null}
        </p>
        {shown?.back ? <BringBack key={shown.back.request} ref={undoRef} way={shown.back} describedBy={textId} onProblem={explain}>Undo</BringBack> : null}
      </div>
      <div className={cn('space-y-6', shown && '[--lab-notice:4.5rem] md:[--lab-notice:5rem]')}>{children}</div>
    </Context>
  )
}

/** The one button that brings a thing back, here and in the list of what was deleted. */
export function BringBack({ way, onProblem, describedBy, ref, children }: { way: WayBack; onProblem: (problem: RemovalProblem) => void; describedBy?: string; ref?: RefObject<HTMLButtonElement | null>; children: ReactNode }) {
  const { restore } = useRemovals()
  // One request at a time: state updates land after the next click can.
  const sent = useRef(false)
  const [busy, setBusy] = useState(false)

  async function press() {
    if (sent.current) return
    sent.current = true
    setBusy(true)
    const problem = await restore(way)
    // Once it is back, the button waits for its page to go.
    if (!problem) return
    sent.current = false
    setBusy(false)
    onProblem(problem)
  }

  return (
    <button ref={ref} type="button" className={cn(buttonClass({ variant: 'secondary', size: 'sm' }), 'shrink-0 aria-disabled:opacity-50 max-xl:h-11')} onClick={() => void press()} aria-describedby={describedBy} aria-busy={busy || undefined} aria-disabled={busy || undefined}>
      {children}
    </button>
  )
}
