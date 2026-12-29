'use client'

import { ChevronDown } from 'lucide-react'
import type { ReactNode } from 'react'
import MissingValue from '@/components/ui/MissingValue'
import Menu, { type MenuItem } from '@/components/ui/Menu'
import { formatFullDay } from '@/lib/format-date'
import { partRows } from '@/lib/model-lab/question/find'
import type { Ask, Move, Part, Role } from '@/lib/model-lab/question/types'
import { ASK, LAB, ROLE_ROWS, ROLE_WORDS } from '@/lib/model-lab/question/words'
import SettingField from './SettingField'
import styles from './Ask.module.css'

/** What the open list is for: a new thing in a role, or something in the place of a line. */
export type Adding = Readonly<{ role: Role; line: string | null; as: 'add' | 'measure' | 'other_thing'; query: string }>
type Acts = Readonly<{ ask: Ask; act: (moves: readonly Move[]) => void; onAdd: (adding: Adding) => void; busy: boolean }>

/** The menu of a thing in the question. The chip opens it, and so does its name in "This will run". */
export function PartMenu({ part, ask, act, onAdd, busy, className, words, children }: Acts & Readonly<{ part: Part; /** The words of the sentence that open it, when it is not the chip. */ words?: string; className: string; children: ReactNode }>) {
  const { line, name, role, settings } = part
  const others = ask.found.filter((found) => found.line === line).flatMap((found) => found.others)
  const list = (as: Adding['as'], query: string) => () => onAdd({ role, line, as, query })
  const items: readonly MenuItem[] = [
    ...(Object.keys(ROLE_WORDS) as Role[]).map((to) => ({ id: to, label: ROLE_WORDS[to], checked: to === role, onSelect: () => { if (to !== role) act([{ do: 'role', line, role: to }]) } })),
    ...others.map((other, i) => ({ id: `other-${i}`, label: other.name, separated: i === 0, onSelect: () => act(other.moves) })),
    { id: 'measure', label: `${ASK.anotherMeasure} ${name}`, separated: true, onSelect: list('measure', name) },
    { id: 'thing', label: ASK.anotherThing, onSelect: list('other_thing', '') },
    { id: 'remove', label: ASK.remove, onSelect: () => act([{ do: 'remove', line }]) },
  ]
  const foot = settings.length ? (close: () => void) => <div className={styles.menuFoot}>{settings.map((setting) => <SettingField key={setting.path} setting={setting} busy={busy} onMove={(moves) => { close(); act(moves) }} />)}</div> : undefined
  return <Menu label={`${words ?? `${name}${part.how ? ` ${part.how}` : ''}`}, ${ASK.inThisQuestion}`} items={items} foot={foot} className={className}>{children}</Menu>
}

/** The things that were found, by what they are in the question, and the words that were not. */
export default function Things({ adding, addButton, ...acts }: Acts & Readonly<{ adding: Adding | null; addButton: React.RefObject<HTMLButtonElement | null> }>) {
  const { ask, act, onAdd } = acts
  const rows = partRows(ask.parts)
  const single = ask.found.length ? ASK.foundInIt : ask.kind === null ? ASK.inQuestion : ROLE_ROWS.about
  const loose = ask.found.filter((found) => found.line === null)
  const last = rows.at(-1)
  const add = (role: Role) => (
    <button ref={addButton} type="button" className={styles.quiet} aria-expanded={adding?.as === 'add'} onClick={() => onAdd({ role, line: null, as: 'add', query: '' })}>{LAB.addThing}</button>
  )
  return (
    <div className={styles.roles} data-things="">
      {(rows.length ? rows : [{ role: 'about' as const, byRole: false, parts: [] }]).map((row) => (
        <div key={row.role} className={styles.role} role="group" aria-label={row.byRole ? ROLE_ROWS[row.role] : single}>
          <span className={styles.cap}>
            {row.byRole ? ROLE_ROWS[row.role] : single}
            {row.role === 'reads' && row.parts.every((part) => part.from === 'example') ? <span className={styles.capNote}>{ASK.fromExample}</span> : null}
          </span>
          <div className={styles.chips}>
            {row.parts.map((part) => (
              <PartMenu key={part.line} part={part} {...acts} className={styles.chip}>
                <span>{part.name}{part.how ? <> <span className={styles.how}>{part.how}</span></> : null}</span>
                <ChevronDown size={14} aria-hidden="true" />
              </PartMenu>
            ))}
            {row === last || !last ? (
              <>
                {loose.map((found) => (found.others.length ? (
                  <Menu key={found.text} label={found.text} className={styles.chip} items={found.others.map((other, i) => ({ id: String(i), label: other.name, onSelect: () => act(other.moves) }))}><span>{found.text}</span><ChevronDown size={14} aria-hidden="true" /></Menu>
                ) : <span key={found.text} className={styles.word}>{found.text}</span>))}
                {add(row.role)}
              </>
            ) : null}
          </div>
        </div>
      ))}
      {ask.not_found.length ? (
        <div className={styles.role} role="group" aria-label={ASK.notFound}>
          <span className={styles.cap}>{ASK.notFound}</span>
          <div className={styles.chips}>
            {ask.not_found.map((word) => (
              <span key={word.text} className={styles.word}>
                <MissingValue variant="label" reason={word.text} />
                {word.asked_for ? <span className={styles.fine}>{ASK.askedOn} {formatFullDay(word.asked_for)}</span> : null}
              </span>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  )
}
