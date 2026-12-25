import Link from 'next/link'
import LanguageSwitch from '@/components/legal/LanguageSwitch'
import { SiteHeader, sharedHeaderSpacerClass } from '@/components/marketing/site-chrome'
import { legalPath, type LegalLanguage, type OpenLegalDocument } from '@/lib/legal'
import { LEGAL_PAGE_WORDS } from '@/lib/legal/page-words'
import styles from './Legal.module.css'

export default function LegalHub({ documents, language, languages }: {
  documents: readonly OpenLegalDocument[]
  language: LegalLanguage
  languages: readonly LegalLanguage[]
}) {
  return (
    <main className={styles.page}>
      <SiteHeader />
      <div className={sharedHeaderSpacerClass} aria-hidden="true" />
      <div className={styles.column} lang={language}>
        <h1 className={styles.title}>{LEGAL_PAGE_WORDS[language].list}</h1>
        <LanguageSwitch language={language} languages={languages} />
        <ul className={styles.hub}>
          {documents.map(({ slug, title, description }) => (
            <li key={slug}>
              <Link href={legalPath(slug, language)}>
                <strong>{title}</strong>
                <span>{description}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </main>
  )
}
