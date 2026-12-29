'use client'

import { ChevronDown, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import type { Choices as All, Facts, Move } from '@/lib/model-lab/question/types'
import { apartSays, ASK, LAB } from '@/lib/model-lab/question/words'
import { cn } from '@/lib/utils'
import SettingField from './SettingField'
import styles from './Ask.module.css'

/** On a phone the rest is behind one row. */
const FIRST = 3
type Props = Readonly<{ choices: All; facts: Facts | null; open: ReadonlySet<number>; onOpen: (open: ReadonlySet<number>) => void; onMove: (moves: readonly Move[]) => void; busy: boolean }>

/** "Chosen by us": every choice with its value, and Change, which opens the settings of that one in its place. */
export default function Choices({ choices, facts, open, onOpen, onMove, busy }: Props) {
  const [unfolded, setUnfolded] = useState(false)
  const { list, count, settings } = choices
  const can = list.filter((choice) => choice.settings.length > 0)
  const all = can.every((choice) => open.has(choice.number))
  const folded = list.filter((choice, i) => i >= FIRST && !open.has(choice.number)).length
  const toggle = (number: number) => { const next = new Set(open); if (!next.delete(number)) next.add(number); onOpen(next) }
  return (
    <section className={styles.panel} aria-labelledby="ask-choices" data-choices="">
      <h2 id="ask-choices" className={styles.h2}>{ASK.chosen}, {count}</h2>
      <ol className={styles.ours}>
        {list.map((choice, i) => {
          const shown = open.has(choice.number), changes = choice.settings.length > 0
          const hold = choice.key === 'apart' && choice.note ? ` (${choice.note.toLowerCase()})` : ''
          return (
            <li key={choice.key} data-ask-choice={choice.number} data-open={shown || undefined} data-more={(i >= FIRST && !shown && !unfolded) || undefined}>
              <span className={styles.number} aria-hidden="true">{choice.number}</span>
              <span className={styles.name} id={`ask-choice-${choice.number}`}>{choice.name}{shown ? hold : ''}</span>
              {shown ? null : <span className={styles.value}>{choice.says}{choice.note ? <span className={styles.note}>{choice.note}</span> : null}</span>}
              {changes ? (
                <button type="button" className={cn(styles.quiet, styles.changeButton)} aria-expanded={shown} aria-describedby={`ask-choice-${choice.number}`} onClick={() => toggle(choice.number)}>
                  <span className={styles.changeWord}>{shown ? ASK.close : LAB.change}</span>
                  {shown ? <ChevronDown size={16} aria-hidden="true" className={styles.go} /> : <ChevronRight size={16} aria-hidden="true" className={styles.go} />}
                </button>
              ) : null}
              {shown ? (
                <div className={styles.settings}>
                  {choice.settings.map((setting) => <SettingField key={setting.path} setting={setting} onMove={onMove} busy={busy} named={choice.settings.length === 1} />)}
                  {choice.key === 'apart' ? <>{facts?.apart ? <p className={styles.fine}>{apartSays(facts).join(' ')}</p> : null}<p className={styles.fine}>{ASK.finalStep}</p></> : null}
                </div>
              ) : null}
            </li>
          )
        })}
      </ol>
      {folded > 0 && !unfolded ? <button type="button" className={styles.moreRow} onClick={() => setUnfolded(true)}>{folded} more choices<ChevronDown size={16} aria-hidden="true" /></button> : null}
      <p className={styles.oursFoot}>
        Give a choice two or more values and each one is a try. {count} choices hold {settings} settings.{' '}
        {can.length ? <button type="button" className={styles.quiet} onClick={() => { setUnfolded(!all); onOpen(new Set(all ? [] : can.map((choice) => choice.number))) }}>{all ? ASK.closeAll : <>{ASK.seeAll} {settings}</>}</button> : null}
      </p>
    </section>
  )
}
