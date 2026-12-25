'use client'

import Link from 'next/link'
import { useState, type CSSProperties, type ReactNode } from 'react'
import BrowserWindow from '../../../window/BrowserWindow'
import Play from '../Play'
import scene from '../Scene.module.css'
import styles from './Tanks.module.css'
import { CHOICES, FIRST, optionsOf, phraseOf, sentence, STEPS, type Slot, type Thesis as Choice } from './thesis'

/** The seven tanks along the pipe, in the units of the plate. */
const TANKS = [[122, 222], [121.9, 404.1], [354.3, 518.6], [354.3, 315], [577.5, 356.1], [577.2, 592.9], [821.3, 588.8]]
/** When each step is said in the sentence: the tanks fill in that order. */
const TURN = [1, 0, 2, 5, 4, 6, 7]

/**
 * A thesis has seven steps, and seven tanks stand on one pipe. The sentence in the window writes itself, and each phrase
 * fills the tank of its step. A phrase opens its choices, as does its tank; another choice fills the tank again.
 */
export default function Thesis({ id, head, plate, credit }: { id: string; head: ReactNode; plate: ReactNode; credit: ReactNode }) {
  const [thesis, change] = useState<Choice>(FIRST)
  const [open, show] = useState<Slot>('model')
  /** How often a step was chosen anew, so that its tank fills again. */
  const [filled, fill] = useState(() => STEPS.map(() => 0))
  const { step, title } = CHOICES[open]
  const many = open === 'features'
  const chosen = (at: number) => many ? thesis.features.includes(at) : thesis[open as Exclude<Slot, 'features'>] === at
  const hint = optionsOf(open)[many ? thesis.features.at(-1)! : thesis[open as Exclude<Slot, 'features'>]].hint

  const choose = (at: number) => {
    if (many) {
      const next = thesis.features.includes(at) ? thesis.features.filter((other) => other !== at) : [...thesis.features, at].sort()
      if (!next.length) return
      change({ ...thesis, features: next })
    } else change({ ...thesis, [open]: at })
    fill(filled.map((times, of) => of === step ? times + 1 : times))
  }

  let turn = 0
  return (
    <Play className={`${scene.scene} ${styles.scene}`} aria-labelledby={id} start={0.6} lasts={5200}>
      <div className={`${scene.stage} ${styles.stage}`}>
        {head}
        <div className={styles.place}>
          <div className={styles.plan}>
            {plate}
            <svg className={styles.pipe} viewBox="0 0 1440 832" aria-hidden="true">
              <path pathLength={1} d={`M${TANKS.map((tank) => tank.join(' ')).join('L')}`} />
            </svg>
            {TANKS.map(([x, y], at) => (
              <button key={at} type="button" className={styles.tank} aria-pressed={at === step} onClick={() => show(STEPS[at].opens)} style={{ '--x': x, '--y': y, '--n': at, '--turn': TURN[at] } as CSSProperties}>
                <i key={filled[at]} data-again={filled[at] ? '' : undefined} />
                <span className={styles.name}><b>{STEPS[at].name}</b> <span>{STEPS[at].says(thesis)}</span></span>
              </button>
            ))}
          </div>
          <i className={styles.start} data-start />
        </div>
        <div className={`${scene.window} ${styles.window}`}>
          <BrowserWindow address="/lab/new" width={478} height={520} alt="A new thesis: one sentence, in which every underlined phrase is a choice" className={scene.browser}>
            <div className={styles.page}>
              <h3>New thesis</h3>
              <p className={styles.sentence}>
                {sentence(thesis).map((piece, at) => (
                  <span key={typeof piece === 'string' ? at : piece.slot} className={typeof piece !== 'string' && piece.mark ? styles.whole : undefined} style={{ '--turn': typeof piece === 'string' ? turn : turn++ } as CSSProperties}>
                    {typeof piece === 'string' ? piece : <><button type="button" aria-expanded={piece.slot === open} onClick={() => show(piece.slot)}>{phraseOf(thesis, piece.slot)}</button>{piece.mark}</>}
                  </span>
                ))}
              </p>
              <fieldset className={styles.choices}>
                <legend><span>Step {step + 1} of 7</span> {title}</legend>
                <div data-few={optionsOf(open).length < 4 ? '' : undefined}>
                  {optionsOf(open).map(({ name }, at) => (
                    <label key={`${open}-${at}`}>
                      <input type={many ? 'checkbox' : 'radio'} name="front-a-choice" checked={chosen(at)} onChange={() => choose(at)} />
                      {name}
                    </label>
                  ))}
                </div>
                <p>{hint}</p>
              </fieldset>
              <div className={styles.run}>
                <Link href="/lab/new" prefetch={false}>Run test</Link>
                <p><b>Ready to run</b> Past prices. Not a forecast.</p>
              </div>
            </div>
          </BrowserWindow>
          <i className={`${scene.line} ${styles.along}`} />
          <i className={`${scene.line} ${styles.down}`} />
          <i className={`${scene.line} ${styles.into}`} />
        </div>
      </div>
      {credit}
    </Play>
  )
}
