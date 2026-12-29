import Link from 'next/link'
import styles from './Directory.module.css'

const COLUMNS = [
  { title: 'Rankings', links: [['This week', '/picks/weekly'], ['Long term', '/picks/long-term'], ['Income', '/picks/income'], ['Short term', '/picks/short-term'], ['Screener', '/screener']] },
  { title: 'Markets', links: [['Today', '/markets'], ['Correlation', '/markets/network'], ['Calendar', '/calendar']] },
  { title: 'Method', links: [['How it works', '/product#flow'], ['Methodology', '/product#methodology'], ['Limits', '/product#limits'], ['Sources', '/sources']] },
] as const

/** Where else the site goes, in three columns, above the footer that every page has. */
export default function Directory() {
  return (
    <div className={styles.directory} data-home-directory>
      <div className={styles.columns}>
        {COLUMNS.map(({ title, links }) => (
          <nav key={title} aria-label={title}>
            <h2>{title}</h2>
            <ul>
              {links.map(([label, href]) => <li key={href}><Link prefetch={false} href={href}>{label}</Link></li>)}
            </ul>
          </nav>
        ))}
      </div>
    </div>
  )
}
