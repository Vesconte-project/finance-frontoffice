import { MISSING_REASON } from '@/lib/missing-value'
import MissingValue from '@/components/ui/MissingValue'
import { rowDay } from '@/lib/model-lab/question/numbers'
import { PART_TEXT, simpleWord, unavailableWord } from '@/lib/model-lab/question/words'
import type { Answer, Json, Setting, SimpleAnswer } from '@/lib/model-lab/question/types'
import styles from './parts.module.css'

/** The value of a setting: the words that the server gave it, a day, or the value itself. */
function valueText(setting: Setting, answer: Answer, value: Json = setting.value): string {
  if (Array.isArray(value)) return value.map((one) => valueText(setting, answer, one)).join(', ')
  const option = setting.options.find((each) => JSON.stringify(each.value) === JSON.stringify(value))
  if (option) return option.says
  if (value === null) return PART_TEXT.none
  if (typeof value === 'boolean') return value ? PART_TEXT.yes : PART_TEXT.no
  if (typeof value === 'object') return JSON.stringify(value)
  const text = String(value)
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return rowDay(text, 'day')
  if (setting.path.includes('simple') || setting.path.includes('against')) return simpleWord(text as SimpleAnswer, answer.type) ?? text
  return text.replaceAll('_', ' ')
}

/** Part 9: the question in words, each choice with its settings, and the whole question as text. */
export default function QuestionAsked({ answer }: { answer: Answer }) {
  const { question, made, data, at } = answer
  if (!question) return <MissingValue reason={unavailableWord(answer, 'question')} variant="label" />
  return (
    <div className={styles.stack} data-question-asked="">
      <div className={styles.says}>{question.says.map((line, i) => <p key={i}>{line.map((part) => part.text).join('')}</p>)}</div>
      {question.choices ? (
        <section aria-label={PART_TEXT.choices}>
          <h4>{PART_TEXT.choices}</h4>
          <ol className={styles.choices}>
            {question.choices.list.map((choice) => (
              <li key={choice.key}>
                <span className={styles.at} aria-hidden="true">{choice.number}</span>
                <span>{choice.name}</span>
                <span className={styles.value}>{choice.says}{choice.note ? <span className="block font-normal text-content-secondary">{choice.note}</span> : null}</span>
                {choice.settings.length ? (
                  <details className={`${styles.fold} col-span-full md:col-start-3`}>
                    <summary>{PART_TEXT.settings}</summary>
                    <dl className={styles.pairs}>{choice.settings.map((setting) => <div key={setting.path}><dt>{setting.name}</dt><dd>{valueText(setting, answer)}</dd></div>)}</dl>
                  </details>
                ) : null}
              </li>
            ))}
          </ol>
        </section>
      ) : <MissingValue reason={MISSING_REASON.notRecorded} variant="label" />}
      <details className={styles.fold}>
        <summary>{PART_TEXT.whole}</summary>
        <pre className={styles.whole} tabIndex={0} data-lenis-prevent="">{JSON.stringify(question.whole, null, 2)}</pre>
      </details>
      <dl className={styles.pairs}>
        <div><dt>{PART_TEXT.made}</dt><dd>{rowDay(at, 'day')}</dd></div>
        {([[PART_TEXT.name, question.name], [PART_TEXT.definition, made.definition], [PART_TEXT.engine, made.engine], [PART_TEXT.trust, made.trust], [PART_TEXT.data, data.name]] as const).map(([name, value]) => (
          <div key={name}><dt className="shrink-0">{name}</dt><dd className="font-mono text-xs">{value ?? <MissingValue reason={MISSING_REASON.notRecorded} variant="label" subject={name} />}</dd></div>
        ))}
      </dl>
    </div>
  )
}
