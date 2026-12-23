import HomeStudyShell from '../HomeStudyShell'
import HomeFooter from '../HomeFooter'
import HeroSearch from '../HeroSearch'
import WasItAlone from './WasItAlone'
import Except from './Except'
import WillItGoUp from './WillItGoUp'
import styles from './HomeIdea.module.css'

/** One idea, its proof, its exception and what it cannot tell. */
export default function HomeIdea() {
  return (
    <HomeStudyShell
      footer={<HomeFooter />}
      hero={
        <div className={styles.first}>
          <div className={styles.words}>
            <h1 data-field-obstacle>Nothing <span>moves alone.</span></h1>
            <p data-field-obstacle>
              <span>Vesconte publishes research on listed companies:</span>{' '}
              <span>what they earn, what they pay out and what moves with them.</span>
            </p>
            <div className={styles.search} data-field-obstacle><HeroSearch placeholder="Search companies and funds" /></div>
          </div>
        </div>
      }
    >
      <WasItAlone />
      <Except />
      <WillItGoUp />
    </HomeStudyShell>
  )
}
