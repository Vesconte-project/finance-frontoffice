import Link from 'next/link'
import { legalPath, type LegalLanguage } from '@/lib/legal'
import { LEGAL_PAGE_WORDS } from '@/lib/legal/page-words'
import styles from './Legal.module.css'

/** Moves between the two languages of a legal page. Absent while the page has only one. */
export default function LanguageSwitch({ slug, language, languages }: {
  slug?: string
  language: LegalLanguage
  languages: readonly LegalLanguage[]
}) {
  if (languages.length < 2) return null
  return (
    <nav aria-label={LEGAL_PAGE_WORDS[language].languages} className={styles.languages}>
      {languages.map((option) => (
        <Link key={option} href={legalPath(slug, option)} lang={option} hrefLang={option} aria-current={option === language ? 'page' : undefined}>
          {LEGAL_PAGE_WORDS[option].language}
        </Link>
      ))}
    </nav>
  )
}
