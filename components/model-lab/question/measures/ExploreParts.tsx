'use client'

import { useRouter } from 'next/navigation'
import { buttonClass } from '@/components/ui/Button'
import { labHref } from '@/lib/model-lab/ia'
import { EMPTY_BODY, keepDraft } from '@/lib/model-lab/question/draft'
import type { Explore, Move } from '@/lib/model-lab/question/types'
import { KIND_WORDS, LAB } from '@/lib/model-lab/question/words'
import { cn } from '@/lib/utils'
import styles from './Explore.module.css'

/** Opens the page to ask with these moves. The question goes in the tab and not in the address. */
function useAskWith(): (moves: readonly Move[], starter?: string) => void {
  const router = useRouter()
  return (moves, starter) => { keepDraft({ ...EMPTY_BODY, from: starter ? { starter } : null, moves }); router.push(labHref.ask()) }
}

/** The page to ask, with this thing in the question. */
export function ExploreButton({ explore, foot = false }: { explore: Explore; /** With the questions at the end of the page, on a phone alone: its band has no room. */ foot?: boolean }) {
  const askWith = useAskWith()
  const { concept, thing, detail } = explore
  return <button type="button" className={cn(buttonClass({ size: 'sm' }), foot ? styles.footButton : styles.button)} aria-label={`${LAB.explore}: ${explore.name}`} onClick={() => askWith([{ do: 'add', concept, thing, detail, role: 'about' }])} {...(foot ? { 'data-explore-foot': '' } : { 'data-explore-button': '' })}>{LAB.explore}</button>
}

export function ExploreBlock({ explore }: { explore: Explore }) {
  const askWith = useAskWith()
  return (
    <section className={styles.block} aria-labelledby="in-the-lab" data-explore-block="">
      <div className={styles.head}><h2 id="in-the-lab" className={styles.h2}>{LAB.inTheLab}</h2><span className={styles.kind}>{explore.name}</span><ExploreButton explore={explore} foot /></div>
      <ul className={styles.questions}>
        {explore.starters.map((starter) => (
          <li key={starter.starter}>
            <span className={styles.question}>{starter.title}</span>
            <span className={styles.kind}>{KIND_WORDS[starter.kind]}</span>
            <button type="button" className={styles.ask} aria-label={`${LAB.askThis}: ${starter.title}`} onClick={() => askWith(starter.moves, starter.starter)}>{LAB.askThis}</button>
          </li>
        ))}
      </ul>
    </section>
  )
}
