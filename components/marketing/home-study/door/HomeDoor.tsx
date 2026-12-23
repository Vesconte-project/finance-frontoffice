import Link from 'next/link'
import { BRAND_NAME } from '@/components/marketing/site-config'
import { humanWeek, weekStart } from '@/lib/calendar-model'
import { formatDayMonth } from '@/lib/format-date'
import HomeStudyShell from '../HomeStudyShell'
import DoorSearch from './DoorSearch'
import styles from './HomeDoor.module.css'

const LINKS = [['Method', '/product#methodology'], ['Pricing', '/pricing'], ['Contact', '/faq#contact'], ['Sign in', '/sign-in']] as const

/** What each room holds for a visitor without an account, and the week it opens on. */
function rooms(today: string) {
  const monday = weekStart(today)
  return [
    { name: 'Rankings', href: '/picks/weekly', holds: 'Ten companies in one sector, new every Monday', when: `Week of ${formatDayMonth(monday)}` },
    { name: 'Correlation', href: '/markets/network', holds: 'Companies whose shares move together', when: 'New every week' },
    { name: 'Calendar', href: '/calendar', holds: 'Results, dividends and economic dates', when: humanWeek(monday, today) },
  ]
}

/** One screen: a line that says what this is, the search as the headline, the rooms, the last line. */
export default function HomeDoor() {
  const today = new Date().toISOString().slice(0, 10)
  return (
    <HomeStudyShell
      footer={null}
      hero={
        <div className={styles.door} data-door>
          <div className={styles.head}>
            <p className={styles.what}>
              <span data-field-obstacle>
                {BRAND_NAME} researches listed companies: what they earn, what they pay out and what moves with them.
              </span>
            </p>
            <DoorSearch invitation="Look up a company" note="Companies and funds, by name or code" />
          </div>
          <nav className={styles.rooms} aria-label="Contents">
            <ul>
              {rooms(today).map(({ name, href, holds, when }) => (
                <li key={href} className={styles.room}>
                  <Link prefetch={false} href={href} className={styles.name} data-room={name.toLowerCase()} data-field-obstacle>{name}</Link>
                  <p className={styles.holds} data-field-obstacle>{holds}</p>
                  <span className={styles.when} data-field-obstacle>{when.replaceAll(' ', '\u00a0')}</span>
                </li>
              ))}
            </ul>
          </nav>
          <footer className={styles.last}>
            <p data-field-obstacle>© {today.slice(0, 4)} {BRAND_NAME}. Research, not personal advice.</p>
            <ul>
              {LINKS.map(([label, href]) => (
                <li key={href}><Link prefetch={false} href={href} data-field-obstacle>{label}</Link></li>
              ))}
            </ul>
          </footer>
        </div>
      }
    />
  )
}
