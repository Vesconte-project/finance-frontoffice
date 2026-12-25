import SegmentedControl from '@/components/ui/SegmentedControl'
import BrowserWindow from '../../../window/BrowserWindow'
import scene from '../Scene.module.css'
import { CALLS, type Day } from './calls'
import styles from './Day.module.css'

const DAYS = ['Yesterday', 'Today'] as const

/** The kept model's page on one of the two days. */
export default function Calls({ day, onDay }: { day: Day; onDay: (day: Day) => void }) {
  const calls = CALLS.map((company) => ({ name: company.name, ...company[day], new: day === 'Today' && company.Today.in !== company.Yesterday.in }))
  const inside = calls.filter((call) => call.in).length
  return (
    <BrowserWindow address="/lab/models/my-8-stocks" width={478} height={520} alt={`The calls of a model, an example: ${day.toLowerCase()}`} className={scene.browser}>
      <div className={styles.page}>
        <div className={styles.title}><h3>My 8 stocks against SPY</h3><span>Example</span></div>
        <div className={styles.set}>
          <SegmentedControl options={DAYS} value={day} onChange={onDay} ariaLabel="Day" />
          <p><b>{inside} in</b>, of {calls.length}</p>
          <span className={styles.bar} aria-hidden="true">{calls.map(({ name }, at) => <i key={name} data-in={at < inside ? '' : undefined} />)}</span>
        </div>
        <table>
          <thead><tr><th scope="col">Company</th><th scope="col">Beats SPY</th><th scope="col">Call</th></tr></thead>
          <tbody>
            {calls.map((call) => (
              <tr key={call.name} data-in={call.in ? '' : undefined}>
                <th scope="row">{call.name}</th>
                <td>{call.sure}% sure</td>
                <td>
                  <svg viewBox="0 0 10 10" aria-hidden="true">{call.in ? <path d="M5 1 9.5 9h-9z" /> : <circle cx="5" cy="5" r="3.6" />}</svg>
                  {call.in ? 'In' : 'Out'}
                  {call.new ? <small>was {call.in ? 'out' : 'in'}</small> : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className={styles.rule}>In from 55% sure. Out under 50%. Between, no change.</p>
      </div>
    </BrowserWindow>
  )
}
