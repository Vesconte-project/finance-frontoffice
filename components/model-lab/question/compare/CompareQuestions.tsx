import Link from 'next/link'
import { Suspense } from 'react'
import LabPath from '@/components/model-lab/LabPath'
import StatePrompt from '@/components/ui/StatePrompt'
import { buttonClass } from '@/components/ui/Button'
import { labHref } from '@/lib/model-lab/ia'
import { rowDay } from '@/lib/model-lab/question/numbers'
import type { Answer, Compared, Questions, Tries } from '@/lib/model-lab/question/types'
import { COMPARE, LAB, TYPE_WORDS, fiveCounting, fiveNumbers, rowsText, unavailableWord } from '@/lib/model-lab/question/words'
import type { Loaded } from '@/lib/model-lab/context'
import FiveNumbers from '../numbers/FiveNumbers'
import TheDifference from './TheDifference'

/** Two answers side by side: first what differs in the question, then both sets of five numbers. With one side, `others` are the runs to pick the second from. */
export type CompareQuestionsProps = Readonly<{ a: Answer; b: Answer | null; others: Questions | null; /** The difference between the two, by itself: the rest of the page stands without it, and does not wait for it. */ apart: Promise<Loaded<Compared>> | null }>

const saysOf = (answer: Answer): string => answer.question?.says.map((line) => line.map((p) => p.text).join('')).join(' ') ?? answer.title
const daysOf = (answer: Answer): string | null => (answer.period ? `${rowDay(answer.period.first, answer.period.row_is)} to ${rowDay(answer.period.last, answer.period.row_is)}, ${rowsText(answer.period.rows, answer.period.row_is)}` : null)

/** What the two do not share: the question, the kind, the days, and each choice that differs. */
function differences(a: Answer, b: Answer): readonly Readonly<{ name: string; a: string; b: string }>[] {
  const rows = [{ name: 'Question', a: saysOf(a), b: saysOf(b) }, { name: 'The answer is', a: TYPE_WORDS[a.type], b: TYPE_WORDS[b.type] }, { name: 'Days', a: daysOf(a) ?? 'It did not run', b: daysOf(b) ?? 'It did not run' }]
  const choices = new Map((b.question?.choices?.list ?? []).map((c) => [c.key, c]))
  const own = new Set((a.question?.choices?.list ?? []).map((c) => c.key))
  for (const c of a.question?.choices?.list ?? []) rows.push({ name: c.name, a: c.says, b: choices.get(c.key)?.says ?? 'Not part of it' })
  for (const c of choices.values()) if (!own.has(c.key)) rows.push({ name: c.name, a: 'Not part of it', b: c.says })
  return rows.filter((r) => r.a !== r.b)
}

/**
 * What each side calls itself. Two tries of one question are told apart by the setting that changed, in the
 * server's words; two runs with one name by the number of their try. Never the same words twice.
 */
export function sideNames(a: Answer, b: Answer): readonly [string, string] {
  if (a.short_name !== b.short_name) return [a.short_name, b.short_name]
  const rowOf = (tries: Tries, x: Answer) => tries.rows.find((t) => t.test_id === x.test_id && t.version === (x.version?.number ?? null))
  // The older of the two was read before the newer one was a try: the table that has both says what changed.
  const tries = [a.tries, b.tries].find((t) => t && rowOf(t, a) && rowOf(t, b)) ?? null
  const values = (x: Answer): string | null => {
    const row = tries && rowOf(tries, x)
    return row ? tries.columns.map((name, i) => `${name}: ${(row.values[i] ?? '').toLowerCase()}`).join(', ') || null : null
  }
  const own = [values(a), values(b)] as const
  if (own[0] && own[1] && own[0] !== own[1]) return [own[0], own[1]]
  const numbered = (x: Answer) => `${x.short_name}, try ${x.version && x.version.of > 1 ? `${x.try.number}.${x.version.number}` : x.try.number}`
  return numbered(a) !== numbered(b) ? [numbered(a), numbered(b)] : [`${a.short_name}, first`, `${b.short_name}, second`]
}

function Numbers({ answer }: { answer: Answer }) {
  const statement = answer.trust?.statements[0]
  if (!statement && answer.trust?.state !== 'counting') return <StatePrompt compact id="lab.question.no-numbers" params={{ name: unavailableWord(answer, 'trust') }} actions={(copy) => <Link href={labHref.answer(answer.test_id, answer.version?.number)} className={buttonClass({ variant: 'secondary', size: 'sm' })}>{copy.primary}</Link>} />
  return <FiveNumbers five={statement ? fiveNumbers(statement, answer) : fiveCounting(answer)} heading="h3" counting={!statement} partsOf={labHref.answer(answer.test_id, answer.version?.number)} />
}

const LINK = 'inline-flex min-h-6 items-center text-content-primary underline decoration-[var(--line-strong)] underline-offset-[3px] [@media(pointer:coarse)]:min-h-11'

export default function CompareQuestions({ a, b, others, apart }: CompareQuestionsProps) {
  const side = (x: Answer) => ({ testId: x.test_id, version: x.version?.number ?? null })
  const same = b ? differences(a, b) : []
  const names = b ? sideNames(a, b) : null
  return (
    <div className="min-w-0 space-y-6" data-compare-questions="">
      <header className="space-y-2">
        <LabPath steps={[{ label: LAB.runs, href: labHref.runs() }, { label: 'Compare' }]} />
        <h1 className="text-[26px] font-medium leading-tight text-content-primary sm:text-[30px]">Compare two answers</h1>
      </header>
      {!b ? (
        <section aria-labelledby="second" className="space-y-3 rounded-md border border-[var(--line)] bg-[var(--surface)] px-5 py-5 sm:px-6">
          <h2 id="second" className="text-section-title text-content-primary">Pick the second</h2>
          <p className="text-body-sm text-content-secondary">The first is: {a.title}</p>
          {others?.items.some((row) => row.opens === 'question' && row.state === 'finished' && row.test_id !== a.test_id) ? (
            <ul>
              {others.items.filter((row) => row.opens === 'question' && row.state === 'finished' && row.test_id !== a.test_id).map((row) => (
                <li key={row.test_id} className="border-b border-[var(--line-soft)] py-2 last:border-b-0">
                  <Link prefetch={false} href={labHref.compareAnswers(side(a), { testId: row.test_id })} className={LINK}>{row.title}</Link>
                  <p className="text-caption text-content-muted">{row.type_says}</p>
                </li>
              ))}
            </ul>
          ) : <StatePrompt compact id="lab.question.compare-none" actions={(copy) => <Link href={labHref.ask()} className={buttonClass({ variant: 'secondary', size: 'sm' })}>{copy.primary}</Link>} />}
        </section>
      ) : (
        <>
          <section aria-labelledby="differs" className="min-w-0 space-y-3 rounded-md border border-[var(--line)] bg-[var(--surface)] px-5 py-5 sm:px-6">
            <h2 id="differs" className="text-section-title text-content-primary">What differs</h2>
            <dl className="min-w-0">
              <div className="hidden gap-6 border-b border-[var(--line)] pb-2 text-label-sm font-medium text-content-primary sm:grid sm:grid-cols-[10rem_1fr_1fr]"><span /><span>{names![0]}</span><span>{names![1]}</span></div>
              {same.map((row) => (
                <div key={row.name} className="grid gap-x-6 gap-y-1 border-b border-[var(--line-soft)] py-3 text-body-sm last:border-b-0 sm:grid-cols-[10rem_1fr_1fr]">
                  <dt className="text-content-muted">{row.name}</dt>
                  <dd className="min-w-0 text-content-primary"><span className="text-caption text-content-muted sm:sr-only">{names![0]}: </span>{row.a}</dd>
                  <dd className="min-w-0 text-content-primary"><span className="text-caption text-content-muted sm:sr-only">{names![1]}: </span>{row.b}</dd>
                </div>
              ))}
              {same.length === 0 ? <p className="text-body-sm text-content-secondary">Nothing: the same question on the same days.</p> : null}
            </dl>
          </section>
          {apart ? (
            <section aria-labelledby="difference" className="min-w-0 space-y-3 rounded-md border border-[var(--line)] bg-[var(--surface)] px-5 py-5 sm:px-6" data-the-difference="">
              <h2 id="difference" className="text-section-title text-content-primary">{COMPARE.title}</h2>
              <Suspense fallback={<p role="status" className="text-body-sm text-content-secondary">{COMPARE.reading}</p>}><TheDifference apart={apart} names={names!} sides={[side(a), side(b)]} rowIs={a.period?.row_is ?? 'other'} /></Suspense>
            </section>
          ) : null}
          <div className="grid min-w-0 gap-5 lg:grid-cols-2">
            {[a, b].map((x, i) => (
              <section key={i} aria-label={names![i]} className="min-w-0 space-y-3">
                <div>
                  <h2 className="text-lg font-medium text-content-primary"><Link prefetch={false} href={labHref.answer(x.test_id, x.version?.number)} className={LINK}>{names![i]}</Link></h2>
                  <p className="text-body-sm text-content-secondary">{x.title}</p>
                </div>
                <Numbers answer={x} />
              </section>
            ))}
          </div>
        </>
      )}
      <p className="text-caption text-content-muted">{LAB.past}</p>
    </div>
  )
}
