import Link from 'next/link'
import { ChevronRight } from 'lucide-react'
import MissingValue from '@/components/ui/MissingValue'
import { labHref } from '@/lib/model-lab/ia'
import type { ModelItem } from '@/lib/model-lab/life/read'
import { LIFE, modelUnder, nowWords, recordWords } from '@/lib/model-lab/life/words'
import { MarkKeys, Marks } from './Marks'
import styles from './life.module.css'

/** The models of the reader: what each one says now, what came of the ones before, and how often luck does as well. */
export default function ModelRows({ models, near }: { models: readonly ModelItem[]; /** The last day of the data: a date near it goes without its year. */ near: string }) {
  return (
    <div className="space-y-2.5">
      <ul className={styles.models} data-models="">
        <li className={`${styles.modelRow} ${styles.modelHead}`} aria-hidden="true"><span>{LIFE.model}</span><span>{LIFE.now}</span><span>{LIFE.soFar}</span><span>{LIFE.against}</span><span /></li>
        {models.map((model) => {
          const now = nowWords(model, near), record = recordWords(model)
          return (
            <li key={model.id} className={styles.modelRow} data-model={model.id}>
              <div className={styles.rowName}>
                <h3 className={styles.modelName}><Link href={labHref.keptModel(model.id)}>{model.name}</Link></h3>
                <span className={styles.small}>{modelUnder(model)}</span>
              </div>
              <div className={styles.rowNow}>
                <span className="sr-only">{LIFE.now}: </span>
                <span className={styles.nowValue}>{now.value ?? <MissingValue variant="label" reason={LIFE.none} />}</span>
                <span className={styles.small}>{now.under}</span>
              </div>
              <div className={styles.rowMarks}>{model.marks.length ? <Marks marks={model.marks} /> : <span className={styles.small}>{LIFE.none}</span>}</div>
              <div className={styles.rowScore}>
                <span className="sr-only">{LIFE.against}: </span>
                <span className={styles.score}>{record.score}</span>
                <span className={styles.small}>{record.under}</span>
              </div>
              <ChevronRight size={16} aria-hidden="true" />
            </li>
          )
        })}
      </ul>
      <MarkKeys marks={models.flatMap((model) => model.marks.map((one) => one.mark))} />
    </div>
  )
}
