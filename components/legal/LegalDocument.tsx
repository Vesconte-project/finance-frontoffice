import Link from 'next/link'
import Fold from '@/components/model-lab/results/Fold'
import LegalText from '@/components/legal/LegalText'
import { SiteHeader, sharedHeaderSpacerClass } from '@/components/marketing/site-chrome'
import LanguageSwitch from '@/components/legal/LanguageSwitch'
import { legalPath, type LegalBlock, type OpenLegalDocument } from '@/lib/legal'
import { formatFullDay, formatFullDayPt } from '@/lib/format-date'
import { LEGAL_PAGE_WORDS } from '@/lib/legal/page-words'
import { cn } from '@/lib/utils'
import styles from './Legal.module.css'

function Block({ block }: { block: LegalBlock }) {
  if (block.kind === 'text') return <p className={cn('reading-copy', styles.text)}><LegalText text={block.text} /></p>
  if (block.kind === 'list') {
    return (
      <ul className={cn('reading-copy', styles.list)}>
        {block.items.map((item) => <li key={item}><LegalText text={item} /></li>)}
      </ul>
    )
  }
  // The roles keep it a table for a screen reader on a phone, where it is drawn as stacked rows.
  return (
    <table role="table" className={styles.table} data-columns={block.head.length}>
      <caption>{block.caption}</caption>
      <thead role="rowgroup">
        <tr role="row">{block.head.map((cell) => <th key={cell} role="columnheader" scope="col">{cell}</th>)}</tr>
      </thead>
      <tbody role="rowgroup">
        {block.rows.map(([first, ...rest]) => (
          <tr key={first} role="row">
            <th role="rowheader" scope="row"><LegalText text={first} /></th>
            {rest.map((cell, index) => <td key={index} role="cell" data-label={block.head[index + 1]}><LegalText text={cell} /></td>)}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export default function LegalDocument({ document }: { document: OpenLegalDocument }) {
  const words = LEGAL_PAGE_WORDS[document.language]
  return (
    <main className={styles.page}>
      <SiteHeader />
      <div className={sharedHeaderSpacerClass} aria-hidden="true" />
      <div className={styles.column} lang={document.language}>
        <h1 className={styles.title}>{document.title}</h1>
        <p className={styles.meta}>
          {words.version} {document.version}
          {document.effectiveDate ? <> · {words.since} <time dateTime={document.effectiveDate}>{(document.language === 'pt' ? formatFullDayPt : formatFullDay)(document.effectiveDate)}</time></> : null}
        </p>
        <LanguageSwitch slug={document.slug} language={document.language} languages={document.languages} />
        {document.draft ? <p className={styles.draft} data-legal-draft="">{words.draft}</p> : null}

        <div className={styles.layout}>
          <Fold summary={words.contents} from="xl" className={styles.contents}>
            <nav aria-label={words.contents}>
              <p className={styles.contentsTitle} aria-hidden="true">{words.contents}</p>
              <ol>
                {document.sections.map(({ id, title }) => <li key={id}><a href={`#${id}`}>{title}</a></li>)}
              </ol>
            </nav>
          </Fold>
          <div className="min-w-0">
            {document.summary.length > 0 ? (
              <section className={styles.summary} aria-labelledby="in-short">
                <h2 id="in-short">{words.summary}</h2>
                <ul className={cn('reading-copy', styles.list)}>
                  {document.summary.map((line) => <li key={line}><LegalText text={line} /></li>)}
                </ul>
              </section>
            ) : null}
            {document.sections.map(({ id, title, blocks }) => (
              <section key={id} id={id} className={styles.section} aria-labelledby={`${id}-title`}>
                <h2 id={`${id}-title`}>{title}</h2>
                {blocks.map((block, index) => <Block key={index} block={block} />)}
              </section>
            ))}
            <p className={styles.allDocuments}>
              <Link href={legalPath(undefined, document.language)} prefetch={false} className={styles.link}>{words.all}</Link>
            </p>
          </div>
        </div>
      </div>
    </main>
  )
}
