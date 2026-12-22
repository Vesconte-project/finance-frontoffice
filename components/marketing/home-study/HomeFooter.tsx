import Link from 'next/link'
import VesconteMark from '@/components/brand/VesconteMark'
import { BRAND_NAME, CONTACT_EMAIL } from '@/components/marketing/site-config'
import styles from './HomeFooter.module.css'

const COLUMNS = [
  { title: 'Rankings', links: [['This week', '/picks/weekly'], ['Long term', '/picks/long-term'], ['Income', '/picks/income'], ['Short term', '/picks/short-term'], ['Screener', '/screener']] },
  { title: 'Markets', links: [['Today', '/markets'], ['Correlation', '/markets/network'], ['Calendar', '/calendar']] },
  { title: 'Method', links: [['How it works', '/product#flow'], ['Methodology', '/product#methodology'], ['Limits', '/product#limits'], ['Model Lab', '/lab']] },
  { title: BRAND_NAME, links: [['Product', '/product'], ['Pricing', '/pricing'], ['FAQ', '/faq'], ['Contact', '/faq#contact'], ['Sign in', '/sign-in']] },
] as const

/** The end of the homepage: every public part of the site, in four columns. */
export default function HomeFooter() {
  return (
    <footer className={styles.footer} data-home-footer>
      <div className={styles.column}>
        <div className={styles.columns}>
          <div className={styles.brand}>
            <Link prefetch={false} href="/" aria-label={BRAND_NAME}><VesconteMark /></Link>
            <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
          </div>
          {COLUMNS.map(({ title, links }) => (
            <nav key={title} aria-label={title}>
              <h2>{title}</h2>
              <ul>
                {links.map(([label, href]) => <li key={href}><Link prefetch={false} href={href}>{label}</Link></li>)}
              </ul>
            </nav>
          ))}
        </div>
        <div className={styles.legal}>
          <span>© {new Date().getUTCFullYear()} {BRAND_NAME}</span>
          <span>Research, not personal advice.</span>
        </div>
      </div>
    </footer>
  )
}
