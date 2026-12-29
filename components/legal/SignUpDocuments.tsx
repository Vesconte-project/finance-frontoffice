import Link from 'next/link'
import { legalPath, openLegalDocuments } from '@/lib/legal'
import styles from './Legal.module.css'

/**
 * Under the sign-up form: where to read the documents first. It never says that signing up accepts
 * them; the box in the form does that. Nothing while they are not open.
 */
export default function SignUpDocuments() {
  const both = (language: 'en' | 'pt') => {
    const open = new Set(openLegalDocuments(process.env, language).map(({ slug }) => slug))
    return open.has('terms') && open.has('privacy')
  }
  if (!both('en')) return null
  return (
    <div className={styles.signUpDocuments}>
      <p className={styles.signUp}>
        Read the <Link href={legalPath('terms')} className={styles.link}>Terms of service</Link> and
        the <Link href={legalPath('privacy')} className={styles.link}>Privacy policy</Link>. Accounts are for people aged 18 or over.
      </p>
      {both('pt') ? (
        <p lang="pt" className={styles.signUp}>
          Lê os <Link href={legalPath('terms', 'pt')} hrefLang="pt" className={styles.link}>Termos de serviço</Link> e
          a <Link href={legalPath('privacy', 'pt')} hrefLang="pt" className={styles.link}>Política de privacidade</Link>. As contas são para maiores de 18 anos.
        </p>
      ) : null}
    </div>
  )
}
