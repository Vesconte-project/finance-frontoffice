'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useId, useRef, useState } from 'react'
import { useRemovals } from '@/components/model-lab/RemovalNotice'
import { buttonClass } from '@/components/ui/Button'
import Dialog from '@/components/ui/Dialog'
import Menu, { type MenuItem } from '@/components/ui/Menu'
import PromptPanel from '@/components/ui/PromptPanel'
import { labHref } from '@/lib/model-lab/ia'
import { question } from '@/lib/model-lab/question/client'
import { FILE_WORDS, LAB, RESULT, sizeText, UNAVAILABLE_WORDS } from '@/lib/model-lab/question/words'
import type { Answer, Files } from '@/lib/model-lab/question/types'
import { whatGoes } from '@/lib/model-lab/removals'
import { stateCopy } from '@/lib/state-copy'
import styles from './answer.module.css'

type Props = Readonly<{ of: Pick<Answer, 'test_id' | 'question_id' | 'title' | 'can' | 'kept_at' | 'shared_at'>; version: number | null; canCompare: boolean }>
type Open = 'files' | 'rename' | 'delete' | null

/** What a person does with a result. An action that is not in `can` is not drawn. */
export default function ResultActions({ of, version, canCompare }: Props) {
  const router = useRouter()
  const id = useId()
  const { remove } = useRemovals()
  const [kept, setKept] = useState(of.kept_at !== null)
  const [shared, setShared] = useState(of.shared_at !== null)
  const [busy, setBusy] = useState(false)
  const [said, setSaid] = useState<Readonly<{ text: string; failed: boolean }>>({ text: '', failed: false })
  const [open, setOpen] = useState<Open>(null)
  const [files, setFiles] = useState<Files | 'reading' | 'failed'>('reading')
  const [name, setName] = useState(of.title)
  const [problem, setProblem] = useState<string | null>(null)
  const moreRef = useRef<HTMLDivElement>(null)
  const firstRef = useRef<HTMLButtonElement>(null)
  const nameRef = useRef<HTMLInputElement>(null)
  const can = (what: Answer['can'][number]) => of.can.includes(what)
  const at = version ?? 1

  async function act(run: () => Promise<string>) {
    if (busy) return
    setBusy(true)
    setSaid({ text: '', failed: false })
    try {
      setSaid({ text: await run(), failed: false })
    } catch {
      setSaid({ text: RESULT.keepFailed, failed: true })
    } finally {
      setBusy(false)
    }
  }
  const keep = () => act(async () => {
    const now = (await question.keep(of.test_id, at, !kept)).kept_at !== null
    setKept(now)
    return now ? RESULT.keptSaid : RESULT.notKept
  })
  const share = () => act(async () => {
    const now = (await question.share(of.question_id, !shared)).shared_at !== null
    setShared(now)
    return now ? RESULT.sharedSaid : RESULT.unsharedSaid
  })
  function readFiles() {
    setFiles('reading')
    question.files(of.test_id).then(setFiles, () => setFiles('failed'))
  }
  function show(what: Exclude<Open, null>) {
    setProblem(null)
    if (what === 'files') readFiles()
    if (what === 'rename') setName(of.title)
    setOpen(what)
  }
  async function rename() {
    const title = name.trim()
    if (!title || busy) return
    setBusy(true)
    setProblem(null)
    try {
      await question.rename(of.question_id, title)
      setOpen(null)
      setSaid({ text: RESULT.renamed, failed: false })
      router.refresh()
    } catch {
      setProblem(RESULT.renameFailed)
    } finally {
      setBusy(false)
    }
  }
  async function erase() {
    if (busy) return
    setBusy(true)
    setProblem(null)
    const refused = await remove('run', of.test_id, labHref.runs())
    if (!refused) return
    setBusy(false)
    setProblem(refused.text)
  }

  const items: readonly MenuItem[] = [
    ...(can('share') ? [{ id: 'share', label: shared ? RESULT.unshare : RESULT.share, onSelect: () => void share() }] : []),
    ...(can('download') ? [{ id: 'download', label: RESULT.download, onSelect: () => show('files') }] : []),
    ...(can('rename') ? [{ id: 'rename', label: RESULT.rename, onSelect: () => show('rename') }] : []),
    ...(can('delete') ? [{ id: 'delete', label: RESULT.delete, separated: true, onSelect: () => show('delete') }] : []),
  ]
  const erasing = stateCopy('lab.delete-confirm', { list: whatGoes('run', 0, 0) })
  const returnTo = { get current() { return moreRef.current?.querySelector('button') ?? null } }

  return (
    <div className={styles.actions} data-result-actions="">
      {canCompare ? <Link href={labHref.compareAnswers({ testId: of.test_id, version })} className={styles.quiet}>{RESULT.compare}</Link> : null}
      {can('keep') ? <button type="button" data-in-person="" className={styles.quiet} aria-pressed={kept} aria-disabled={busy || undefined} onClick={() => void keep()}>{kept ? RESULT.kept : RESULT.keep}</button> : null}
      {items.length ? <div ref={moreRef}><Menu label={RESULT.more} items={items} align="end" className={styles.quiet}>{RESULT.more}</Menu></div> : null}
      {can('test_again') ? <Link href={labHref.ask({ from: of.test_id, version: at })} className={`${buttonClass()} ${styles.push}`}>{LAB.testAgain}</Link> : null}
      <p role="status" className={said.failed ? styles.said : 'sr-only'}>{said.text}</p>

      <Dialog open={open === 'files'} onClose={() => setOpen(null)} labelledBy={`${id}-files`} initialFocusRef={firstRef} returnFocusRef={returnTo}>
        <div className="p-6" data-files="">
          <h2 id={`${id}-files`} className="text-card-title pr-10">{RESULT.filesTitle}</h2>
          <div aria-live="polite" className="py-3">
            {files === 'reading' ? <p className={styles.fine}>{RESULT.filesReading}</p> : files === 'failed' ? <p className={styles.fine}>{RESULT.filesFailed}</p> : (
                <ul className={styles.files}>
                  {files.items.map((file) => (
                    <li key={file.name}>{/* The answer saves itself as a file. In a tab of its own, one that does not come can say why. */}
                      <a className={styles.quiet} href={`/api/model-lab/question/tests/${of.test_id}/files/${file.name}`} target="_blank" rel="noreferrer">{FILE_WORDS[file.name] ?? file.name}</a>{file.bytes === null ? null : <span className={styles.fine}>{sizeText(file.bytes)}</span>}</li>
                  ))}
                  {files.left_out.map((file) => <li key={file.name}><span>{FILE_WORDS[file.name] ?? file.name}</span><span className={styles.fine}>{UNAVAILABLE_WORDS[file.code]}</span></li>)}
                </ul>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {files === 'reading' ? null : <button type="button" className={buttonClass({ variant: 'secondary' })} onClick={readFiles}>{files === 'failed' ? RESULT.tryAgain : 'Read again'}</button>}
            <button ref={firstRef} type="button" className={buttonClass({ variant: 'ghost' })} onClick={() => setOpen(null)}>{RESULT.close}</button>
          </div>
        </div>
      </Dialog>

      <Dialog open={open === 'rename'} onClose={() => setOpen(null)} labelledBy={`${id}-rename`} initialFocusRef={nameRef} returnFocusRef={returnTo}>
        <form className="space-y-4 p-6" onSubmit={(event) => { event.preventDefault(); void rename() }}>
          <h2 id={`${id}-rename`} className="text-card-title pr-10">{RESULT.renameTitle}</h2>
          <label className="block space-y-1.5"><span className="text-caption">{RESULT.newName}</span><input ref={nameRef} className={styles.field} value={name} maxLength={200} required onChange={(event) => setName(event.target.value)} /></label>
          <p role="status" className={problem ? styles.fine : 'sr-only'}>{problem}</p>
          <div className="flex flex-wrap gap-2">
            <button type="submit" className={buttonClass()} aria-disabled={busy || undefined}>{RESULT.save}</button>
            <button type="button" className={buttonClass({ variant: 'ghost' })} onClick={() => setOpen(null)}>{RESULT.cancel}</button>
          </div>
        </form>
      </Dialog>

      <Dialog open={open === 'delete'} onClose={() => setOpen(null)} labelledBy={`${id}-delete`} describedBy={`${id}-delete-says`} returnFocusRef={returnTo}>
        <PromptPanel
          status={erasing.status} statusLabel={erasing.statusLabel} title={erasing.title} titleId={`${id}-delete`} description={erasing.description} descriptionId={`${id}-delete-says`}
          actions={
            <div className="w-full space-y-3">
              <p role="status" className={problem ? styles.fine : 'sr-only'}>{problem}</p>
              <div className="flex flex-wrap gap-2">
                <button type="button" data-in-person="" className={buttonClass()} aria-disabled={busy || undefined} onClick={() => void erase()}>{erasing.primary}</button>
                <button type="button" className={buttonClass({ variant: 'secondary' })} onClick={() => setOpen(null)}>{erasing.secondary}</button>
              </div>
            </div>
          }
        />
      </Dialog>
    </div>
  )
}
